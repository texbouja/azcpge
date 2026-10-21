import type { NextRequest } from 'next/server';
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { affectations, classes, cohortes, fils, filsMessages, inscriptions, lmsPublications, matieres, personnes } from '@/db/schema';
import { nomAffiche } from '@/lib/sis/noms';
import { exigerEcran, gardeDe } from '@/lib/sis/garde';
import { accesA } from '@/lib/sis/rbac';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { gestesSurLAnnonce, lienDeLAnnonce, publicRetenu, type Annonce, type Lecteur } from '@/lib/lms/annonces';
import { cohortesDeLActeur } from '@/lib/lms/acces';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import type { AnnonceVue, PublicPossible } from '@/components/lms/types';
import { fichiersDes } from '@/lib/lms/mur-fichiers';

/**
 * Le lecteur d'une adresse : ses classes, ses activités. `tout` : la portée
 * `consulter_tout` ; `tenir` : l'action `tenir_le_mur` (0.34.3).
 */
async function lecteurDe(base: ReturnType<typeof baseSis>, adresse: string, tout: boolean, tenir: boolean): Promise<Lecteur> {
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
    tenir,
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
  const lecteur = await lecteurDe(base, garde.adresse, tout, garde.peut('lms', 'tenir_le_mur'));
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

/**
 * **Le lecteur du mur d'une autre adresse** (0.23.1) — la même entrée que
 * `exigerLeMur`, sans requête : de quoi demander si cette personne lit une
 * annonce, pour la citer. Rien, si elle n'entre pas au mur.
 */
export async function lecteurDuMur(base: ReturnType<typeof baseSis>, adresse: string): Promise<Lecteur | null> {
  const garde = await gardeDe(adresse);
  const { ecrans } = garde.session;
  if (!accesA(ecrans, 'lms', 'consulter') && !accesA(ecrans, 'lms', 'annoncer')) return null;
  return lecteurDe(base, garde.adresse, !!ecrans.lms?.consulter_tout, garde.peut('lms', 'tenir_le_mur'));
}

/**
 * Les annonces telles que le mur les montre à ce lecteur : noms, lien, et ce
 * que son menu lui offre. Le public ne s'y montre plus : seuls ceux qu'elle
 * vise la lisent (0.34.3).
 */
export async function vuesDesAnnonces(mur: Pick<Mur, 'base' | 'fuseau'>, lecteur: Lecteur, annonces: Annonce[]): Promise<AnnonceVue[]> {
  const { base } = mur;
  const auteurs = [...new Set(annonces.map((a) => a.auteur))];
  const lesCohortes = [...new Set(annonces.map((a) => a.cohorteId).filter((k): k is string => !!k))];
  const ids = annonces.map((a) => a.id);
  const lesPublications = [...new Set(annonces.map((a) => a.publicationId).filter((p): p is string => !!p))];
  const [noms, nomsDeCohorte, comptes, publications, fichiers] = await Promise.all([
    auteurs.length ? base.select({ email: personnes.email, prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(inArray(personnes.email, auteurs)) : [],
    lesCohortes.length ? base.select({ id: cohortes.id, nom: cohortes.nom }).from(cohortes).where(inArray(cohortes.id, lesCohortes)) : [],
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
      : [],
    // Ses fichiers et son illustration (0.66).
    fichiersDes(base, 'annonce', ids)
  ]);
  const publication = new Map(publications.map((p) => [p.id, p]));
  const nomDe = new Map(noms.map((n) => [n.email.toLowerCase(), nomAffiche(n.prenom, n.nom)]));
  const commentaires = new Map(comptes.map((c) => [c.id, c.n]));
  const cohorte = new Map(nomsDeCohorte.map((c) => [c.id, c.nom]));

  return annonces.map((a) => ({
    id: a.id,
    auteur: a.auteur,
    nom: nomDe.get(a.auteur.toLowerCase()) ?? a.auteur,
    emiseLe: heureMuraleDuCentre(a.emiseLe, mur.fuseau),
    modifieeLe: a.modifieeLe ? heureMuraleDuCentre(a.modifieeLe, mur.fuseau) : null,
    epinglee: !!a.epingleeLe,
    // Écrits pour elle, ou lus chez ce qu'elle annonce.
    titre: a.titre ?? (a.publicationId ? publication.get(a.publicationId)?.titre : a.cohorteId ? cohorte.get(a.cohorteId) : null) ?? '',
    texte: a.texte ?? (a.publicationId ? publication.get(a.publicationId)?.description : null) ?? '',
    lien: lienDeLAnnonce(a, lecteur),
    gestes: gestesSurLAnnonce(lecteur, a),
    commentaires: commentaires.get(a.id) ?? 0,
    fichiers: fichiers.get(a.id)?.fichiers ?? [],
    illustration: fichiers.get(a.id)?.illustration ?? null
  }));
}

const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : []);

/**
 * **Le public demandé** par la modale (`classeIds`, `eleves`, `professeurs`),
 * vérifié contre ce qu'elle propose : une classe dont tous les élèves sont
 * cochés est retenue comme classe (0.34 § 2).
 */
export async function publicDemande(mur: Pick<Mur, 'base' | 'anneeCourante'>, corps: Record<string, unknown>) {
  const possible = await publicPossible(mur.base, mur.anneeCourante);
  const classeIds = ids(corps.classeIds).filter((c) => possible.classes.some((x) => x.id === c));
  const inscritsParClasse = new Map(possible.classes.map((c) => [c.id, possible.eleves.filter((e) => e.classeIds.includes(c.id)).map((e) => e.id)]));
  const eleves = publicRetenu(classeIds, ids(corps.eleves), inscritsParClasse);
  const professeurs = ids(corps.professeurs).filter((p) => possible.professeurs.some((x) => x.id === p));
  return { classes: eleves.classes, cohortes: [] as string[], personnes: [...eleves.personnes, ...professeurs] };
}

/** Le titre et le texte d'une annonce écrite, bornés ; le champ qui manque, s'il en manque un. */
export function titreEtTexte(corps: Record<string, unknown>): { titre: string; texte: string } | { manque: 'titre' | 'texte' } {
  const titre = typeof corps.titre === 'string' ? corps.titre.trim().slice(0, 200) : '';
  const texte = typeof corps.texte === 'string' ? corps.texte.trim().slice(0, 10000) : '';
  if (!titre) return { manque: 'titre' };
  if (!texte) return { manque: 'texte' };
  return { titre, texte };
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
