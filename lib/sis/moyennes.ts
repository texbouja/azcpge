/**
 * **La grille des moyennes — sa forme, et le calcul de sa dernière colonne.**
 *
 * Pur, et c'est délibéré : **l'écran et le gel doivent trouver le même
 * nombre** (règle 28). Un gel qui recalculerait à sa façon écrirait au
 * bulletin autre chose que ce qui était sous les yeux au moment où l'on a
 * cliqué, et personne ne saurait lequel des deux est le bon.
 */
import { moyenne, pourAfficher } from '@/lib/sis/calcul';

export interface DevoirDeGrille {
  id: string;
  libelle: string;
  jour: string;
  /** `null` quand la date tombe hors des trimestres déclarés. */
  trimestre: number | null;
  coefficient: string;
  /** Vrai quand l'épreuve n'a pas de fourchette : rien n'est sur 20. */
  sansEchelle: boolean;
}

export interface EleveDeGrille {
  personneId: string;
  eleve: string;
  /** Une note sur 20 par devoir, `null` sans saisie ou en cas d'absence. */
  notes: Record<string, number | null>;
}

export interface Grille {
  classeId: string;
  classe: string;
  matiereId: string;
  matiere: string;
  devoirs: DevoirDeGrille[];
  eleves: EleveDeGrille[];
}

/** Ce qu'une moyenne porte : sa valeur, et sur combien de devoirs. */
export interface Moyenne {
  valeur: number;
  devoirs: number;
}

/**
 * **La moyenne de chaque élève de la grille.**
 *
 * `null` pour qui n'a aucune note : ce n'est pas zéro. Un élève sans copie
 * dans une matière n'a pas zéro de moyenne, il n'en a pas — et une absence
 * sort du numérateur *et* du dénominateur (règle 5), puisqu'elle n'entre pas
 * dans la liste des pesées.
 *
 * Le coefficient se demande à l'appelant plutôt que de se lire sur le devoir :
 * l'écran pèse avec ce qui est **appliqué** à l'écran, le gel avec ce qui est
 * **en base**, et les deux passent par le même calcul.
 *
 * `trimestre` restreint aux devoirs de ce trimestre. Sans lui, la moyenne
 * porte sur toute l'année — ce qui se regarde, mais ne se gèle pas.
 *
 * **Elle pèse les notes telles qu'elles s'affichent**, arrondies à deux
 * décimales par la lecture. C'est un choix, et l'inverse du réflexe : garder
 * la précision cachée donnerait une moyenne que personne ne peut refaire à la
 * main depuis la grille qu'il a sous les yeux. Pour un chiffre qu'un conseil
 * relit et qu'un bulletin porte, être **reproductible** vaut mieux qu'être
 * exact à la troisième décimale.
 */
export function moyennesDeLaGrille(
  grille: Pick<Grille, 'devoirs' | 'eleves'>,
  coefficient: (devoir: DevoirDeGrille) => number,
  trimestre?: number | null
): Map<string, Moyenne | null> {
  const retenus = grille.devoirs.filter(
    (d) => trimestre === undefined || trimestre === null || d.trimestre === trimestre
  );

  const parEleve = new Map<string, Moyenne | null>();

  for (const e of grille.eleves) {
    const pesees = retenus
      .filter((d) => e.notes[d.id] !== null && e.notes[d.id] !== undefined)
      .map((d) => ({ note: e.notes[d.id]!, coefficient: coefficient(d) }))
      // Un coefficient à zéro, vide ou à demi tapé ne pèse pas : le laisser
      // entrer donnerait une moyenne fausse pendant qu'on tape.
      .filter((p) => Number.isFinite(p.coefficient) && p.coefficient > 0);

    const m = moyenne(pesees);
    parEleve.set(e.personneId, m === null ? null : { valeur: pourAfficher(m), devoirs: pesees.length });
  }

  return parEleve;
}
