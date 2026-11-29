/**
 * **La grille des moyennes — sa forme, et le calcul de sa dernière colonne.**
 *
 * Pur, et c'est délibéré : **l'écran et le gel doivent trouver le même
 * nombre** (règle 28). Le gel n'a plus lieu ici — il arrête les tuples d'un
 * conseil à sa clôture (`tuplesDeLaGrille`), pas les moyennes de cet écran —
 * mais l'exigence demeure : les deux partent des mêmes pesées, pour que le
 * conseil et le bulletin ne trouvent jamais deux nombres différents.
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
  /**
   * **L'élève peut-il la lire ?** Vrai une fois l'épreuve rendue (0.04.4), et
   * toujours pour un devoir « Colles », dont les notes se lisent à mesure.
   */
  rendu?: boolean;
  /** `colles` : la colonne porte la moyenne de colles du trimestre (0.22, lot 9) — elle s'intitule « Colle ». */
  source?: string | null;
}

export interface EleveDeGrille {
  personneId: string;
  eleve: string;
  /** Une note sur 20 par devoir, `null` sans saisie ou en cas d'absence. */
  notes: Record<string, number | null>;
  /**
   * Les devoirs où l'élève est **déclaré absent**. Sans cette liste, rien ne
   * distinguerait une absence d'une case oubliée : les deux valent `null`
   * dans `notes`, et geler la seconde ferait peser un devoir non saisi.
   */
  absents?: string[];
  /**
   * Les devoirs dont il est **dispensé** (0.04.12) : ni note ni trou. Un
   * dispensé n'entre dans la grille que par la moyenne de colles que la
   * direction lui a posée (Sadik, 29 nov. 2026) ; ses autres cases sont là.
   */
  dispenses?: string[];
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

/** Ce qui pèse dans la moyenne d'un élève pour un devoir — le tuple à geler. */
export interface Tuple {
  personneId: string;
  devoirId: string;
  note: number;
  coefficient: number;
}

/**
 * **Les tuples d'une grille — ce que le gel doit arrêter.**
 *
 * La même sélection que `moyennesDeLaGrille` (mêmes `retenus`, même filtre de
 * coefficient) : le conseil et le gel doivent trouver le même nombre, et le
 * gel ne peut être fidèle à l'écran que s'il part exactement des mêmes
 * pesées. Un devoir sans note pour l'élève, ou de coefficient nul, ne pesait
 * déjà rien avant le gel (règle 5) — il n'y laisse donc aucune ligne.
 */
export function tuplesDeLaGrille(
  grille: Pick<Grille, 'devoirs' | 'eleves'>,
  coefficient: (devoir: DevoirDeGrille) => number,
  trimestre?: number | null
): Tuple[] {
  const retenus = grille.devoirs.filter(
    (d) => trimestre === undefined || trimestre === null || d.trimestre === trimestre
  );

  const tuples: Tuple[] = [];

  for (const e of grille.eleves) {
    for (const d of retenus) {
      const note = e.notes[d.id];
      if (note === null || note === undefined) continue;

      const c = coefficient(d);
      if (!Number.isFinite(c) || c <= 0) continue;

      tuples.push({ personneId: e.personneId, devoirId: d.id, note, coefficient: c });
    }
  }

  return tuples;
}

/** Une copie qu'on n'a ni notée ni déclarée absente. */
export interface Trou {
  personneId: string;
  eleve: string;
  devoirId: string;
  devoir: string;
  jour: string;
}

/**
 * **Les trous d'une grille** — les cases qui empêchent de la geler (règle 30).
 *
 * Un trou, ce n'est pas une absence. L'absence se **déclare** dans *Saisie des
 * notes*, et c'est une réponse : l'élève n'a pas composé, et son coefficient
 * ne pèse nulle part (règle 5). Le vide n'en est pas une — c'est l'aveu qu'on
 * n'a pas fini de saisir. Geler dessus ferait peser sur l'élève un devoir
 * qu'on a seulement oublié.
 *
 * **Ce qui les distingue en base** : une absence est une ligne de `notes`, un
 * trou n'est rien du tout. La grille les rend tous deux `null`, et c'est ce
 * qui oblige à les départager ici — `absent` porte l'information.
 *
 * Un devoir **sans fourchette** n'est pas un trou : rien n'y est sur 20, donc
 * il n'entre dans aucune moyenne et ne peut manquer à personne.
 */
export function trousDeLaGrille(
  grille: Pick<Grille, 'devoirs' | 'eleves'>,
  trimestre?: number | null
): Trou[] {
  const retenus = grille.devoirs.filter(
    (d) =>
      !d.sansEchelle &&
      (trimestre === undefined || trimestre === null || d.trimestre === trimestre)
  );

  const trous: Trou[] = [];

  for (const e of grille.eleves) {
    for (const d of retenus) {
      if (e.notes[d.id] === null || e.notes[d.id] === undefined) {
        if (!e.absents?.includes(d.id) && !e.dispenses?.includes(d.id)) {
          trous.push({
            personneId: e.personneId,
            eleve: e.eleve,
            devoirId: d.id,
            devoir: d.libelle,
            jour: d.jour
          });
        }
      }
    }
  }

  return trous;
}

/**
 * **La moyenne indicative d'une carte** (0.04.5) — les moyennes de matière
 * de l'année, pondérées par le barème par défaut de la filière ; une matière
 * qu'il ne porte pas ne pèse pas. Sans barème, la moyenne simple. Ce n'est
 * pas le chiffre du conseil, qui a ses propres coefficients (règle 12). Pur.
 */
export function moyenneIndicative(
  matieres: ReadonlyArray<{ matiereId: string; moyenne: number | null }>,
  coefficients: Readonly<Record<string, number>> | null
): number | null {
  const pesees = matieres
    .filter((m): m is { matiereId: string; moyenne: number } => m.moyenne !== null)
    .map((m) => ({ note: m.moyenne, poids: coefficients ? (coefficients[m.matiereId] ?? 0) : 1 }))
    .filter((p) => p.poids > 0);
  const total = pesees.reduce((s, p) => s + p.poids, 0);
  if (total === 0) return null;
  return Math.round((pesees.reduce((s, p) => s + p.note * p.poids, 0) / total) * 100) / 100;
}

/**
 * **Le titre d'une colonne** (Sadik, 26 nov. 2026) : « DS 1 », « DS 2 »… dans
 * l'ordre des jours, sur l'année de la grille ; la colonne qui porte la
 * moyenne de colles s'intitule « Colle », sans numéro ni date. Pur.
 */
export function numerosDesDevoirs(devoirs: Array<{ id: string; jour: string; source?: string | null }>): Map<string, number | 'colle'> {
  const numeros = new Map<string, number | 'colle'>();
  let k = 0;
  for (const d of [...devoirs].sort((a, b) => a.jour.localeCompare(b.jour))) numeros.set(d.id, d.source === 'colles' ? 'colle' : ++k);
  return numeros;
}
