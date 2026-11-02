/**
 * **Le fil de l'accueil, côté serveur** (chantier 0.08, lot 3) — les
 * publications du LMS et les annonces du Mur des sept derniers jours, que la
 * personne peut lire. Chaque source lit par la règle de son module :
 * `peutLire` (une publication fermée à la direction, 0.20.7, n'y remonte
 * pas), `lireLeFlux`. Rien ne se recopie : le fil se compose à la lecture.
 *
 * Ce qu'on a écrit soi-même n'y remonte pas : le fil dit ce qui est arrivé.
 * L'annonce qu'émet une publication non plus : la publication y est déjà.
 */
import { and, desc, eq, gte, inArray, isNull } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { cohortes, lmsPublications, matieres, personnes } from '@/db/schema';
import { peutLire, relationsDe, type Acteur } from '@/lib/lms/acces';
import { hrefDeLEspace, hrefDuCours } from '@/lib/lms/barre';
import { lienDeLAnnonce, lireLeFlux, type Lecteur } from '@/lib/lms/annonces';
import { HREF_MUR_ANNONCES } from '@/lib/mur/adresses';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { nomAffiche } from '@/lib/sis/noms';

type Base = ReturnType<typeof baseSis>;

/** La fenêtre du fil (Sadik, 2 nov.). */
export const JOURS_DU_FIL = 7;
const PLAFOND = 60;

export type GenreDEntree = 'publication' | 'annonce';

export interface EntreeDuFil {
  cle: string;
  genre: GenreDEntree;
  /** L'heure murale du centre, `AAAA-MM-JJTHH:MM`. */
  quand: string;
  titre: string;
  /** L'adresse de l'auteur ; son nom se lit à part (`nomsDesAuteurs`). */
  auteur: string;
  /** Une matière, un mot qui situe ; ou rien. */
  contexte: string | null;
  lien: string;
}

export const depuisLe = (maintenant: Date) => new Date(maintenant.getTime() - JOURS_DU_FIL * 86_400_000);

/** Le lien d'une publication, par l'endroit d'où cette personne la lit : sa classe, son activité. */
function lienPour(acteur: Acteur, pub: { id: string; espace: string | null; matiereId: string }, classes: string[], activites: string[]): string {
  if (pub.espace) return `${hrefDeLEspace(pub.espace)}/p/${pub.id}`;
  const activite = activites.find((k) => acteur.cohortes.membre.has(k) || acteur.cohortes.animees.has(k)) ?? activites[0];
  const classe = classes.find((c) => acteur.cours.some((x) => x.classeId === c)) ?? classes[0];
  if (classe && (!activite || acteur.cours.some((x) => x.classeId === classe))) return `${hrefDuCours({ classeId: classe, matiereId: pub.matiereId })}/p/${pub.id}`;
  return activite ? `/lms/activite/${activite}/p/${pub.id}` : '/lms';
}

export async function publicationsDuFil(base: Base, acteur: Acteur, maintenant: Date, fuseau: string): Promise<EntreeDuFil[]> {
  const lignes = await base
    .select()
    .from(lmsPublications)
    .where(and(eq(lmsPublications.annee, acteur.anneeCourante), gte(lmsPublications.publieeLe, depuisLe(maintenant)), isNull(lmsPublications.retireeLe)))
    .orderBy(desc(lmsPublications.publieeLe))
    .limit(PLAFOND * 4);
  const autres = lignes.filter((p) => p.auteur !== acteur.adresse);
  if (!autres.length) return [];
  const relations = await relationsDe(base, autres.map((p) => p.id));
  const lisibles = autres.filter((p) => peutLire(acteur, p, relations)).slice(0, PLAFOND);
  if (!lisibles.length) return [];
  const lesMatieres = await base
    .select({ id: matieres.id, nom: matieres.nomCourt })
    .from(matieres)
    .where(inArray(matieres.id, [...new Set(lisibles.map((p) => p.matiereId))]));
  const matiere = new Map(lesMatieres.map((m) => [m.id, m.nom]));
  return lisibles.map((p) => ({
    cle: `publication:${p.id}`,
    genre: 'publication',
    quand: heureMuraleDuCentre(p.publieeLe as Date, fuseau),
    titre: p.titre,
    auteur: p.auteur,
    contexte: matiere.get(p.matiereId) ?? null,
    lien: lienPour(acteur, p, relations.classes.get(p.id) ?? [], relations.cohortes.get(p.id) ?? [])
  }));
}

export async function annoncesDuFil(base: Base, lecteur: Lecteur, annee: string, maintenant: Date, fuseau: string): Promise<EntreeDuFil[]> {
  const depuis = depuisLe(maintenant);
  const annonces = (await lireLeFlux(base, lecteur, annee, 0, PLAFOND * 2))
    .filter((a) => a.emiseLe && a.emiseLe >= depuis && a.origine !== 'publication' && a.auteur !== lecteur.adresse)
    .slice(0, PLAFOND);
  // L'annonce d'une activité formée n'a pas de titre : c'est l'activité qui a un nom, comme au Mur.
  const activites = [...new Set(annonces.map((a) => a.cohorteId).filter((k): k is string => !!k))];
  const nomDe = new Map(
    activites.length ? (await base.select({ id: cohortes.id, nom: cohortes.nom }).from(cohortes).where(inArray(cohortes.id, activites))).map((k) => [k.id, k.nom]) : []
  );
  return annonces.map((a) => ({
      cle: `annonce:${a.id}`,
      genre: 'annonce',
      quand: heureMuraleDuCentre(a.emiseLe as Date, fuseau),
      titre: a.titre?.trim() || (a.cohorteId ? nomDe.get(a.cohorteId) : null) || (a.texte ?? '').trim().split('\n')[0].slice(0, 120),
      auteur: a.auteur,
      contexte: null,
      lien: lienDeLAnnonce(a, lecteur) ?? `${HREF_MUR_ANNONCES}/${a.id}`
    }));
}

/** Les noms des auteurs, d'un coup ; une adresse sans fiche garde son nom de compte. */
export async function nomsDesAuteurs(base: Base, adresses: string[]): Promise<Record<string, string>> {
  const uniques = [...new Set(adresses.map((a) => a.toLowerCase()))];
  if (!uniques.length) return {};
  const lus = await base.select({ email: personnes.email, prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(inArray(personnes.email, uniques));
  const noms: Record<string, string> = Object.fromEntries(uniques.map((a) => [a, a.split('@')[0]]));
  for (const p of lus) noms[p.email.toLowerCase()] = nomAffiche(p.prenom, p.nom);
  return noms;
}
