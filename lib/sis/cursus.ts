/**
 * **Le statut d'un élève — où il en est dans sa prépa.**
 *
 * `1/2` en première année ; en deuxième, `3/2` la première fois, `5/2` la
 * deuxième, `7/2` la troisième.
 *
 * **Il se stocke, il ne se déduit plus** (Sadik, 23 sept. 2026). Le champ
 * porte une **valeur par défaut éditable** : `1/2` en première année — où
 * aucune autre n'est possible, puisqu'on ne la double pas —, `3/2` en
 * deuxième, que la scolarité corrige pour un `5/2` ou un `7/2`.
 *
 * > **Ce que cela renverse, et pourquoi.** Le 19 sept., la déduction avait
 * > été écartée : un élève peut intégrer le centre directement en `3/2`,
 * > `5/2` ou `7/2`, et « afficher une présomption comme un fait la rend
 * > indiscernable d'une saisie ». L'objection valait contre un affichage
 * > calculé, qu'aucun geste ne pouvait corriger. Elle ne vaut plus contre une
 * > valeur écrite dans un champ éditable, que la fiche d'un inscrit montre et
 * > redresse — et qui peut rester vide quand on entre en cours de parcours.
 *
 * À ne pas confondre avec le **rang**, celui du concours d'accès, qui
 * appartient à la personne : deux champs, deux sens, deux durées de vie.
 */

/** Les statuts qui se saisissent — les quatre, `1/2` compris depuis le 23 sept. */
export const STATUTS = ['1/2', '3/2', '5/2', '7/2'] as const;

export type Statut = (typeof STATUTS)[number];

/** La valeur que prend une inscription neuve, selon l'année de cycle. */
export function statutParDefaut(anneeDeCycle: number | null | undefined): Statut | null {
  if (anneeDeCycle === 1) return '1/2';
  if (anneeDeCycle === 2) return '3/2';

  return null;
}

/**
 * Ce qu'on affiche pour une inscription — la valeur stockée, et rien d'autre.
 *
 * Sans classe, rien à dire : un candidat n'a pas de statut, il en attend un.
 * Un champ vide reste vide : c'est une inscription en cours de parcours que
 * personne n'a encore renseignée, et l'écran l'ignore en silence.
 */
export function statutAffiche(
  anneeDeCycle: number | null | undefined,
  stocke: string | null | undefined
): string | null {
  if (!anneeDeCycle) return null;

  return stocke ?? null;
}

/**
 * **Le statut se saisit dès qu'il y a une inscription**, première année
 * comprise depuis le 23 sept. 2026.
 *
 * Il n'y avait rien à saisir en première année tant que `1/2` se déduisait de
 * la classe. Maintenant qu'il s'écrit, il s'édite : une inscription en cours
 * de parcours peut fort bien n'être ni `1/2` ni `3/2`.
 */
export function seSaisit(anneeDeCycle: number | null | undefined): boolean {
  return !!anneeDeCycle;
}

/**
 * Ce qui s'écrit en base pour une inscription — la valeur proposée si elle
 * appartient au vocabulaire, sinon rien.
 *
 * **Une valeur hors vocabulaire ne s'écrit pas** plutôt que de faire échouer
 * le geste entier : la contrainte de la table la refuserait de toute façon,
 * et un statut mal orthographié ne doit pas empêcher d'inscrire quelqu'un.
 */
export function statutAStocker(
  anneeDeCycle: number | null | undefined,
  propose: string | null | undefined
): Statut | null {
  if (!anneeDeCycle) return null;
  if (!propose) return statutParDefaut(anneeDeCycle);

  return (STATUTS as readonly string[]).includes(propose) ? (propose as Statut) : null;
}
