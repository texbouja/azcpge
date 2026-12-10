/**
 * **Les dispenses** (chantier 0.04.12 ; Sadik, 25 nov. 2026) — un élève
 * dispensé d'une matière pour l'année, posée une fois sur son inscription.
 *
 * Ce qu'elle fait, partout où l'on compte : ses devoirs de la matière ne
 * l'attendent pas (ni copie à saisir, ni case vide au gel), la matière n'a
 * pas de moyenne pour lui, et **sa moyenne générale se calcule sans elle** —
 * Σ coef·moy / Σ coef sur les seules matières qu'il suit. **Sauf reprise**
 * (0.04.15) : quand le centre déclare que la matière dispensée reprend une
 * autre matière, elle a pour moyenne celle de cette autre matière.
 */
import { and, eq, inArray } from 'drizzle-orm';
import { dispenses } from '@/db/schema';
import type { baseSis } from '@/db/client';

type Base = Pick<ReturnType<typeof baseSis>, 'select'>;

/** Les dispenses d'une année : un ensemble de `personne\0matière`. */
export type Dispenses = Set<string>;

export const cleDeDispense = (personneId: string, matiereId: string) => `${personneId}\u0000${matiereId}`;

export const estDispense = (d: Dispenses, personneId: string, matiereId: string | null | undefined) =>
  !!matiereId && d.has(cleDeDispense(personneId, matiereId));

/** Toutes les dispenses de l'année, ou celles de quelques élèves. */
export async function lesDispenses(base: Base, annee: string, personneIds?: string[]): Promise<Dispenses> {
  if (personneIds && !personneIds.length) return new Set();
  const lignes = await base
    .select({ personneId: dispenses.personneId, matiereId: dispenses.matiereId })
    .from(dispenses)
    .where(personneIds ? and(eq(dispenses.annee, annee), inArray(dispenses.personneId, personneIds)) : eq(dispenses.annee, annee));
  return new Set(lignes.map((l) => cleDeDispense(l.personneId, l.matiereId)));
}

/** Les élèves d'une épreuve de la matière, sans ceux qui en sont dispensés. */
export async function sansLesDispenses<E extends { personneId: string }>(base: Base, annee: string, matiereId: string | null, eleves: E[]): Promise<E[]> {
  if (!matiereId || !eleves.length) return eleves;
  const d = await lesDispenses(base, annee, eleves.map((e) => e.personneId));
  return eleves.filter((e) => !estDispense(d, e.personneId, matiereId));
}

/**
 * **Ce que la dispense reprend, pour un élève** (0.04.15) : matière
 * dispensée → la matière reprise et sa moyenne. Une reprise sans moyenne
 * (rien de noté dans la matière reprise) ne donne rien : la matière reste
 * sans moyenne, comme pour un autre élève. Pur.
 */
export function lesReprises(
  d: Dispenses,
  personneId: string,
  reprises: Readonly<Record<string, string>>,
  moyenneDe: (matiereId: string) => number | null | undefined
): Map<string, { de: string; moyenne: number }> {
  const siennes = new Map<string, { de: string; moyenne: number }>();
  for (const [dispensee, de] of Object.entries(reprises)) {
    if (!estDispense(d, personneId, dispensee)) continue;
    const moyenne = moyenneDe(de);
    if (moyenne !== null && moyenne !== undefined) siennes.set(dispensee, { de, moyenne });
  }
  return siennes;
}
