import type { NextRequest } from 'next/server';
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { affectations, classes, cohortes, fils, filsMessages, inscriptions, lmsPublications, matieres, personnes } from '@/db/schema';
import { nomAffiche } from '@/lib/sis/noms';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { droitsSurLAnnonce, lienDeLAnnonce, type Annonce, type Lecteur } from '@/lib/lms/annonces';
import { cohortesDeLActeur } from '@/lib/lms/acces';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import type { AnnonceVue, PublicPossible } from '@/components/lms/types';

/** Le lecteur d'une adresse : ses classes, ses activités. `tout` : la portée `consulter_tout`. */
async function lecteurDe(base: ReturnType<typeof baseSis>, adresse: string, tout: boolean): Promise<Lecteur> {
  const personneId = await personneParAdresse(base, adresse);
  const [lignes, cohortes] = await Promise.all([
    personneId
      ? base.select({ classeId: inscriptions.classeId }).from(inscriptions).where(eq(inscriptions.personneId, personneId))
      : Promise.resolve([]),
    cohortesDeLActeur(base, adresse, personneId)
  ]);
  return {
    adresse,
    tout,
    personneId,
    classes: new Set(lignes.map((l) => l.classeId)),
    cohortes: new Set([...cohortes.membre, ...cohortes.animees.keys()])
  };
}

/**
 * **L'entrée du mur** (chantier 0.34) : qui consulte le LMS, et le staff, qui
 * n'y a que le mur — par l'action `annoncer`, sans `consulter` (plan § 6).
 */
export async function exigerLeMur(request: NextRequest) {
  const parLeLms = await exigerEcran(request, 'lms', 'consulter');
  const verdict = parLeLms.ok ? parLeLms : await exigerEcran(request, 'lms', 'annoncer');
  if (!verdict.ok) return verdict;
  const { garde } = verdict;
  const base = baseSis();
  const { fuseau } = await lireLaConfiguration(base);
  const tout = !!garde.session.ecrans.lms?.consulter_tout;
  const lecteur = await lecteurDe(base, garde.adresse, tout);
  return {
    ok: true as const,
    garde,
    base,
    fuseau,
    lecteur,
    anneeCourante: anneeScolaire(jourDuCentre(new Date(), fuseau)),
    annoncer: garde.peut('lms', 'annoncer')
  };
}

export type Mur = Extract<Awaited<ReturnType<typeof exigerLeMur>>, { ok: true }>;

/** Les annonces telles que le Flux les montre à ce lecteur : noms, public en données, lien. */
export async function vuesDesAnnonces(mur: Pick<Mur, 'base' | 'fuseau'>, lecteur: Lecteur, annonces: Annonce[]): Promise<AnnonceVue[]> {
  const { base } = mur;
  const auteurs = [...new Set(annonces.map((a) => a.auteur))];
  const lesClasses = [...new Set(annonces.flatMap((a) => a.classes))];
  const lesCohortes = [...new Set(annonces.flatMap((a) => a.cohortes))];
  const lesPersonnes = [...new Set(annonces.flatMap((a) => a.personnes))];
  const annees = [...new Set(annonces.map((a) => a.annee))];
  const ids = annonces.map((a) => a.id);
  const lesPublications = [...new Set(annonces.map((a) => a.publicationId).filter((p): p is string => !!p))];
  const [noms, nomsDeClasse, nomsDeCohorte, inscrits, comptes, publications] = await Promise.all([
    auteurs.length ? base.select({ email: personnes.email, prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(inArray(personnes.email, auteurs)) : [],
    lesClasses.length ? base.select({ id: classes.id, nom: classes.nom }).from(classes).where(inArray(classes.id, lesClasses)) : [],
    lesCohortes.length || annonces.some((a) => a.cohorteId)
      ? base
          .select({ id: cohortes.id, nom: cohortes.nom })
          .from(cohortes)
          .where(inArray(cohortes.id, [...new Set([...lesCohortes, ...annonces.map((a) => a.cohorteId).filter((k): k is string => !!k)])]))
      : [],
    // Un nommé inscrit l'année de l'annonce est un élève ; les autres, des professeurs.
    lesPersonnes.length
      ? base
          .select({ personneId: inscriptions.personneId, annee: inscriptions.annee })
          .from(inscriptions)
          .where(and(inArray(inscriptions.personneId, lesPersonnes), inArray(inscriptions.annee, annees)))
      : [],
    // Les commentaires de chaque annonce, ceux qu'on n'a pas masqués.
    ids.length
      ? base
          .select({ id: fils.objetId, n: sql<number>`count(*)::int` })
          .from(fils)
          .innerJoin(filsMessages, eq(filsMessages.filId, fils.id))
          .where(and(eq(fils.nature, 'annonce'), inArray(fils.objetId, ids), isNull(filsMessages.masqueLe)))
          .groupBy(fils.objetId)
      : [],
    // Le titre et la description d'une publication annoncée : les siens, lus chez elle.
    lesPublications.length
      ? base
          .select({ id: lmsPublications.id, titre: lmsPublications.titre, description: lmsPublications.description })
          .from(lmsPublications)
          .where(inArray(lmsPublications.id, lesPublications))
      : []
  ]);
  const publication = new Map(publications.map((p) => [p.id, p]));
  const nomDe = new Map(noms.map((n) => [n.email.toLowerCase(), nomAffiche(n.prenom, n.nom)]));
  const commentaires = new Map(comptes.map((c) => [c.id, c.n]));
  const classe = new Map(nomsDeClasse.map((c) => [c.id, c.nom]));
  const cohorte = new Map(nomsDeCohorte.map((c) => [c.id, c.nom]));
  const eleve = new Set(inscrits.map((i) => `${i.personneId}|${i.annee}`));

  return annonces.map((a) => {
    const eleves = a.personnes.filter((p) => eleve.has(`${p}|${a.annee}`)).length;
    return {
      id: a.id,
      auteur: a.auteur,
      nom: nomDe.get(a.auteur.toLowerCase()) ?? a.auteur,
      emiseLe: heureMuraleDuCentre(a.emiseLe, mur.fuseau),
      // Écrits pour elle, ou lus chez ce qu'elle annonce.
      titre: a.titre ?? (a.publicationId ? publication.get(a.publicationId)?.titre : a.cohorteId ? cohorte.get(a.cohorteId) : null) ?? '',
      texte: a.texte ?? (a.publicationId ? publication.get(a.publicationId)?.description : null) ?? '',
      lien: lienDeLAnnonce(a, lecteur),
      public: {
        classes: a.classes.map((c) => classe.get(c) ?? c).sort(),
        activites: a.cohortes.map((k) => cohorte.get(k) ?? k).sort(),
        eleves,
        professeurs: a.personnes.length - eleves
      },
      moderer: droitsSurLAnnonce(lecteur, a).moderer,
      commentaires: commentaires.get(a.id) ?? 0
    };
  });
}

/**
 * Les classes de l'année hors démonstration, leurs inscrits ; les
 * professeurs affectés cette année, rangés par la matière qu'ils y tiennent.
 */
export async function publicPossible(base: Mur['base'], annee: string): Promise<PublicPossible> {
  const [lesClasses, inscrits, affectes] = await Promise.all([
    base.select({ id: classes.id, nom: classes.nom }).from(classes).where(and(eq(classes.annee, annee), eq(classes.demonstration, false))).orderBy(asc(classes.nom)),
    base
      .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom, classeId: inscriptions.classeId })
      .from(inscriptions)
      .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
      .innerJoin(classes, eq(classes.id, inscriptions.classeId))
      .where(and(eq(inscriptions.annee, annee), eq(classes.demonstration, false)))
      .orderBy(asc(personnes.nom), asc(personnes.prenom)),
    base
      .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom, matiereId: matieres.id, matiere: matieres.nom })
      .from(affectations)
      .innerJoin(classes, eq(classes.id, affectations.classeId))
      .innerJoin(personnes, eq(personnes.id, affectations.personneId))
      .innerJoin(matieres, eq(matieres.id, affectations.matiereId))
      .where(and(eq(classes.annee, annee), eq(classes.demonstration, false)))
      .orderBy(asc(matieres.nom), asc(personnes.nom), asc(personnes.prenom))
  ]);

  const eleves = new Map<string, { id: string; nom: string; classeIds: string[] }>();
  for (const i of inscrits) {
    const e = eleves.get(i.id) ?? { id: i.id, nom: `${i.nom} ${i.prenom}`, classeIds: [] };
    e.classeIds.push(i.classeId);
    eleves.set(i.id, e);
  }
  const lesMatieres = new Map<string, { id: string; nom: string; professeurIds: string[] }>();
  const professeurs = new Map<string, { id: string; nom: string }>();
  for (const a of affectes) {
    const m = lesMatieres.get(a.matiereId) ?? { id: a.matiereId, nom: a.matiere, professeurIds: [] };
    if (!m.professeurIds.includes(a.id)) m.professeurIds.push(a.id);
    lesMatieres.set(a.matiereId, m);
    professeurs.set(a.id, { id: a.id, nom: `${a.nom} ${a.prenom}` });
  }
  return { classes: lesClasses, eleves: [...eleves.values()], matieres: [...lesMatieres.values()], professeurs: [...professeurs.values()] };
}
