/**
 * **Les colles d'un élève, et leur moyenne** (chantier 0.22, lot 9).
 *
 * Une note de colle est la somme des rubriques (plan § 4), sur le barème de
 * la grille de sa matière — 20 le plus souvent, pas toujours. **La moyenne
 * de colles se prend sur 20** : chaque note ramenée à 20, à poids égaux. Un
 * absent sort du numérateur et du dénominateur (règle 5 des DS) : il n'a pas
 * zéro, il n'a pas de note.
 *
 * Rien n'est stocké : la moyenne se calcule ici, pour la fiche, l'écran
 * *Colles* et le devoir « Colles », qui doivent tous dire le même chiffre.
 *
 * **La note ajustée** (0.22.20) : le biais du colleur ôté
 * (`colles-biais.ts`). La colle la porte à côté de sa note ; la moyenne la
 * prend quand elle existe.
 */
export interface ColleDeSuivi {
  id: string;
  /** Le jour de la colle, `AAAA-MM-JJ`. */
  jour: string;
  colleur: string | null;
  /** Le nom seul du colleur — ce que la case d'une semaine a la place de porter. */
  colleurNom?: string | null;
  colleurId: string | null;
  /** La séance : ce qu'une réclamation d'absence vise (0.23). */
  seanceId?: string;
  absent: boolean;
  /** La somme des rubriques ; nulle pour un absent. */
  note: number | null;
  bareme: number;
  /** Sur 20, le biais du colleur ôté (0.22.20) ; absente, la note compte telle quelle. */
  ajustee?: number | null;
  observations: string | null;
}

export interface MatiereDeColles {
  matiereId: string;
  matiere: string;
  colles: ColleDeSuivi[];
  /** Sur 20 ; nulle sans colle notée. */
  moyenne: number | null;
}

const auCentieme = (n: number) => Math.round(n * 100) / 100;

/** La moyenne sur 20 de colles notées — absents et barèmes nuls écartés. Pure. */
export function moyenneDeColles(colles: Array<{ note: number | null; bareme: number; absent: boolean; ajustee?: number | null }>): number | null {
  const notees = colles.filter((c) => !c.absent && c.note !== null && c.bareme > 0);
  if (!notees.length) return null;
  return auCentieme(notees.reduce((s, c) => s + (c.ajustee ?? ((c.note as number) / c.bareme) * 20), 0) / notees.length);
}

/** Les colles comprises entre deux jours (inclus) — un trimestre. Pure. */
export function collesEntre<T extends { jour: string }>(colles: T[], du: string, au: string): T[] {
  return colles.filter((c) => c.jour >= du && c.jour <= au);
}
