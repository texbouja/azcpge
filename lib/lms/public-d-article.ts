import { and, eq, isNotNull } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { affectations, classes, inscriptions, personnes } from '@/db/schema';
import { filiereDuNiveau } from '@/lib/sis/conseil';

type Base = ReturnType<typeof baseSis>;

/**
 * **Le public d'un article** (Sadik, 27 oct. 2026) — des filières et des
 * années du cycle. Il s'adresse à leurs élèves et à **tous leurs
 * professeurs**, toutes matières confondues. Vide, l'article s'adresse à tout
 * le centre.
 *
 * Un lecteur, c'est des **couples** (filière, année) : la classe d'un élève,
 * chacune des classes où un professeur enseigne. Le couple compte, non chaque
 * critère à part : qui enseigne en MPSI et en ECS2 ne lit pas un article des
 * MP de deuxième année.
 */
export interface PublicDArticle {
  filieres: string[];
  annees: number[];
}

/** `tout` : qui n'est ni élève ni professeur — l'administration, la direction, un compte sans fiche — et qui tient le mur. */
export type PublicsDuLecteur = 'tout' | Array<{ filiere: string; annee: number }>;

/** L'article atteint-il ce lecteur ? Son auteur, toujours. Pur. */
export function atteint(publics: PublicsDuLecteur, adresse: string, a: { auteur: string } & PublicDArticle): boolean {
  if (publics === 'tout' || a.auteur === adresse) return true;
  if (!a.filieres.length && !a.annees.length) return true;
  return publics.some((p) => (!a.filieres.length || a.filieres.includes(p.filiere)) && (!a.annees.length || a.annees.includes(p.annee)));
}

/** Le public demandé par la modale, borné ; tout coché revient à tout le centre. Pur. */
export function lireLePublic(corps: Record<string, unknown>, offert: PublicDArticle): PublicDArticle {
  const parmi = <T>(v: unknown, permis: T[]): T[] => (Array.isArray(v) ? permis.filter((x) => v.includes(x)) : []);
  const filieres = parmi(corps.filieres, offert.filieres);
  const annees = parmi(corps.annees, offert.annees);
  return {
    filieres: filieres.length === offert.filieres.length ? [] : filieres,
    annees: annees.length === offert.annees.length ? [] : annees
  };
}

/** Les classes de l'année, en couples (filière, année du cycle). */
async function couples(base: Base, annee: string, ids?: string[]) {
  const lignes = await base.select({ id: classes.id, niveau: classes.niveau, cycle: classes.anneeDeCycle }).from(classes).where(eq(classes.annee, annee));
  return lignes
    .filter((c) => !ids || ids.includes(c.id))
    .flatMap((c) => {
      const filiere = filiereDuNiveau(c.niveau);
      return filiere && c.cycle ? [{ filiere, annee: c.cycle }] : [];
    });
}

/** Ce que la modale offre : les filières et les années des classes de l'année, telles que la base les tient. */
export async function publicsOfferts(base: Base, annee: string): Promise<PublicDArticle> {
  const c = await couples(base, annee);
  return { filieres: [...new Set(c.map((x) => x.filiere))].sort(), annees: [...new Set(c.map((x) => x.annee))].sort() };
}

/**
 * Les couples d'un lecteur : sa classe, et celles où il enseigne, cette
 * année. **Qui n'est ni élève ni professeur lit tout** — l'administration, la
 * direction, un compte sans fiche : le public d'un article dit à quels élèves
 * il s'adresse, pas qui le surveille.
 */
export async function publicsDuLecteur(base: Base, l: { personneId: string | null; tout: boolean; tenir?: boolean }, annee: string): Promise<PublicsDuLecteur> {
  if (l.tout || l.tenir || !l.personneId) return 'tout';
  const [fiche] = await base.select({ statut: personnes.statut }).from(personnes).where(eq(personnes.id, l.personneId)).limit(1);
  if (fiche && !['eleve', 'enseignant', 'candidat', 'ancien'].includes(fiche.statut)) return 'tout';
  const [inscrit, enseigne] = await Promise.all([
    base.select({ id: inscriptions.classeId }).from(inscriptions).where(and(eq(inscriptions.personneId, l.personneId), eq(inscriptions.annee, annee))),
    base.select({ id: affectations.classeId }).from(affectations).where(and(eq(affectations.personneId, l.personneId), eq(affectations.annee, annee), isNotNull(affectations.classeId)))
  ]);
  const ids = [...new Set([...inscrit, ...enseigne].map((x) => x.id))];
  const tous = await couples(base, annee, ids);
  return [...new Map(tous.map((p) => [`${p.filiere}:${p.annee}`, p])).values()];
}
