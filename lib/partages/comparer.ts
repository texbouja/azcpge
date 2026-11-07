import type { Droits } from '@/lib/lms/fichiers';

/**
 * **Comparer un partage voulu au partage posé** (0.42, lots 5 et 6). Pur.
 *
 * `exact` : le partage posé est le voulu, ni plus ni moins. `inclus` : le
 * voulu y figure ; le reste est l'affaire d'un autre (un dossier `Colles`
 * porte le partage de son professeur, et la direction en plus).
 */
export type Mode = 'exact' | 'inclus';

export interface Ecart {
  /** Voulus, absents du partage posé. */
  manquants: string[];
  /** Posés, que la règle ne veut pas (en `exact` seulement). */
  enTrop: string[];
  /** Présents des deux côtés, avec d'autres droits. */
  differents: string[];
}

const DROITS: Array<keyof Droits> = ['mayRead', 'mayAddChildren', 'mayRename', 'mayDelete', 'mayModifyContent', 'mayShare'];

export const memesDroits = (a: Droits, b: Droits): boolean => DROITS.every((d) => !!a[d] === !!b[d]);

/** L'écart, ou `null` quand le partage posé tient la règle. */
export function comparer(voulu: Record<string, Droits>, pose: Record<string, Droits> | null | undefined, mode: Mode): Ecart | null {
  const p = pose ?? {};
  const manquants = Object.keys(voulu).filter((id) => !p[id]);
  const differents = Object.keys(voulu).filter((id) => p[id] && !memesDroits(voulu[id], p[id]));
  const enTrop = mode === 'exact' ? Object.keys(p).filter((id) => !voulu[id]) : [];
  return manquants.length || differents.length || enTrop.length ? { manquants, enTrop, differents } : null;
}

/** Deux partages égaux, à l'ordre près. */
export function memePartage(a: Record<string, Droits> | null | undefined, b: Record<string, Droits> | null | undefined): boolean {
  return comparer(a ?? {}, b, 'exact') === null;
}

/** Le nom court d'un jeu de droits, pour le relevé. */
export function nomDesDroits(d: Droits): string {
  if (d.mayShare) return 'tout';
  if (d.mayModifyContent || d.mayAddChildren) return 'écriture';
  return d.mayRead ? 'lecture' : 'aucun';
}
