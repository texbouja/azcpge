/**
 * **Le statut de cursus — où en est un élève dans sa prépa.**
 *
 * `1/2` en première année ; en deuxième, `3/2` la première fois, `5/2` la
 * deuxième, `7/2` la troisième.
 *
 * **`1/2` ne se stocke pas, il se déduit de la classe.** Les classes portent
 * leur année de cycle, et **on ne double pas la première année en CPGE** : on
 * passe, ou l'on s'en va. Un élève de première année est donc `1/2` par
 * construction, sans ambiguïté possible. L'enregistrer en plus, ce serait se
 * donner une seconde vérité — qui divergerait de la classe le jour d'une
 * réaffectation, et qu'il faudrait alors arbitrer.
 *
 * À ne pas confondre avec le **rang**, qui est celui du concours d'accès au
 * centre et appartient à la personne : deux champs, deux sens, deux durées de
 * vie.
 */

/** Les seuls statuts qui se saisissent — ceux de la deuxième année. */
export const STATUTS_CURSUS = ['3/2', '5/2', '7/2'] as const;

export type StatutCursus = (typeof STATUTS_CURSUS)[number];

/** La première année n'a qu'un statut, et il ne se choisit pas. */
export const PREMIERE_ANNEE = '1/2';

/**
 * Ce qu'on affiche pour une inscription.
 *
 * Sans classe, rien à dire : un candidat n'a pas de cursus, il en attend un.
 */
export function statutAffiche(anneeDeCycle: number | null | undefined, stocke: string | null | undefined): string | null {
  if (!anneeDeCycle) return null;
  if (anneeDeCycle === 1) return PREMIERE_ANNEE;

  // Deuxième année sans mention : c'est la première fois qu'on la fait.
  return stocke ?? STATUTS_CURSUS[0];
}

/**
 * Ce qu'on écrit en base. La première année ne stocke rien — sa valeur se
 * relit de la classe, et deux sources pour une même vérité finissent par se
 * contredire.
 */
export function statutAStocker(anneeDeCycle: number | null | undefined, saisi: string | null | undefined): string | null {
  if (anneeDeCycle !== 2) return null;

  return saisi && (STATUTS_CURSUS as readonly string[]).includes(saisi) ? saisi : null;
}

/** Le statut se saisit-il ? Seulement en deuxième année. */
export function seSaisit(anneeDeCycle: number | null | undefined): boolean {
  return anneeDeCycle === 2;
}
