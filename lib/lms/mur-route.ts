import type { NextRequest } from 'next/server';
import { and, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, cohortes, inscriptions, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { droitsSurLAnnonce, lecteurDe, lienDeLAnnonce, type Annonce, type Lecteur } from '@/lib/lms/annonces';
import type { AnnonceVue } from '@/components/lms/types';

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
  const [noms, nomsDeClasse, nomsDeCohorte, inscrits] = await Promise.all([
    auteurs.length ? base.select({ email: personnes.email, prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(inArray(personnes.email, auteurs)) : [],
    lesClasses.length ? base.select({ id: classes.id, nom: classes.nom }).from(classes).where(inArray(classes.id, lesClasses)) : [],
    lesCohortes.length ? base.select({ id: cohortes.id, nom: cohortes.nom }).from(cohortes).where(inArray(cohortes.id, lesCohortes)) : [],
    // Un nommé inscrit l'année de l'annonce est un élève ; les autres, des professeurs.
    lesPersonnes.length
      ? base
          .select({ personneId: inscriptions.personneId, annee: inscriptions.annee })
          .from(inscriptions)
          .where(and(inArray(inscriptions.personneId, lesPersonnes), inArray(inscriptions.annee, annees)))
      : []
  ]);
  const nomDe = new Map(noms.map((n) => [n.email.toLowerCase(), `${n.prenom} ${n.nom}`]));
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
      titre: a.titre,
      texte: a.texte,
      lien: lienDeLAnnonce(a, lecteur),
      public: {
        classes: a.classes.map((c) => classe.get(c) ?? c).sort(),
        activites: a.cohortes.map((k) => cohorte.get(k) ?? k).sort(),
        eleves,
        professeurs: a.personnes.length - eleves
      },
      moderer: droitsSurLAnnonce(lecteur, a).moderer
    };
  });
}
