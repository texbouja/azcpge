/**
 * **Le calcul — et il n'écrit rien.**
 *
 * Rien de ce qui se calcule ne se stocke (règle 3). La raison est dans le
 * calcul lui-même : l'harmonisation d'une copie dépend des **extrêmes de
 * l'épreuve**, donc corriger une copie déplace toute la classe. Un nombre
 * écrit en base resterait celui d'avant, et personne ne saurait dire lequel
 * des deux est vrai.
 *
 * Ce module est donc pur : il prend des notes brutes, il rend des nombres, et
 * il ne touche à aucune table.
 *
 * **Une absence n'est pas un zéro** (règle 5). Elle sort du numérateur et du
 * dénominateur, elle n'a pas de rang, et elle n'entre pas dans les extrêmes
 * qui fixent l'échelle. Une copie jamais rendue tirerait l'harmonisation vers
 * le bas et donnerait à toute la classe une note que personne n'a méritée.
 */

/** Une copie, telle que la base la rend. */
export interface Copie {
  personneId: string;
  /** La note brute, sur le barème du devoir. `null` quand l'élève est absent. */
  valeur: number | null;
  absent: boolean;
  /**
   * **La note sur 20 fixée à la main** (0.13.7) : elle vaut, et la copie sort
   * de l'échelle des autres. Sur un absent ou un dispensé, sans note brute,
   * c'est la **note décidée** par la direction (0.13.8) : elle vaut aussi,
   * rang compris.
   */
  sur20Fixee?: number | null;
}

/** La copie porte-t-elle une note sur 20 fixée ou décidée ? Pur. */
export const estFixee = (c: Copie) => c.sur20Fixee !== null && c.sur20Fixee !== undefined;

/**
 * La fourchette d'arrivée de l'harmonisation, sur 20.
 *
 * Elle se saisit avec les notes : c'est une décision du centre sur l'épreuve,
 * pas une constante. La poser en dur ici la rendrait invisible, et le jour où
 * un conseil voudrait une autre étendue il faudrait redéployer.
 */
export interface Cible {
  min: number;
  max: number;
}

export type CodeDeRefus = 'epreuve_vide' | 'epreuve_sans_etendue' | 'cible_invalide';

export type Harmonisation =
  | { ok: true; notes: Map<string, number>; source: Etendue }
  | { ok: false; refus: CodeDeRefus; source?: Etendue };

export interface Etendue {
  min: number;
  max: number;
  moyenne: number;
  /** Combien de copies ont compté — les absents n'en sont pas. */
  copies: number;
}

/** Les copies qui comptent : ni absentes, ni sans valeur. */
const composees = (copies: Copie[]) =>
  copies.filter((c): c is Copie & { valeur: number } => !c.absent && c.valeur !== null);

/**
 * **L'étendue effective d'une épreuve** — ce que les copies disent vraiment.
 *
 * C'est elle qui fixe l'échelle, et non le barème : le barème est ce sur quoi
 * la copie était notée, pas ce que quelqu'un a atteint. S'appuyer sur lui
 * donnerait une échelle que les notes réelles ne remplissent pas.
 */
export function etendue(copies: Copie[]): Etendue | null {
  const valables = composees(copies);
  if (valables.length === 0) return null;

  const valeurs = valables.map((c) => c.valeur);
  const somme = valeurs.reduce((s, v) => s + v, 0);

  return {
    min: Math.min(...valeurs),
    max: Math.max(...valeurs),
    moyenne: somme / valeurs.length,
    copies: valeurs.length
  };
}

/**
 * **Harmoniser : porter l'étendue effective sur la fourchette voulue.**
 *
 * Une application affine croissante, et rien de plus :
 *
 * ```
 * h(x) = cible.min + (x − min) × (cible.max − cible.min) / (max − min)
 * ```
 *
 * Elle porte sur **l'épreuve entière** — le devoir et toutes ses classes
 * (règle 4). Harmoniser classe par classe donnerait autant d'échelles que de
 * classes, sous lesquelles un rang ne veut plus rien dire.
 *
 * **Deux refus, et ils se nomment** :
 *
 * - `epreuve_vide` — aucune copie composée. Il n'y a rien à porter ;
 * - `epreuve_sans_etendue` — toutes les copies ont la même note. On ne
 *   redresse pas un point : choisir pour lui une valeur dans la fourchette
 *   serait inventer un écart qui n'existe pas.
 */
export function harmoniser(copies: Copie[], cible: Cible): Harmonisation {
  if (!(cible.max > cible.min)) return { ok: false, refus: 'cible_invalide' };

  const source = etendue(copies);
  if (!source) return { ok: false, refus: 'epreuve_vide' };
  if (source.max === source.min) return { ok: false, refus: 'epreuve_sans_etendue', source };

  const pente = (cible.max - cible.min) / (source.max - source.min);
  const notes = new Map<string, number>();

  for (const c of composees(copies)) {
    notes.set(c.personneId, cible.min + (c.valeur - source.min) * pente);
  }

  return { ok: true, notes, source };
}

/** L'échelle d'une épreuve : son barème et sa fourchette sur 20, chacun facultatif. */
export interface Echelle {
  bareme: number | null;
  min: number | null;
  max: number | null;
}

export type NotesSur20 =
  | { ok: true; notes: Map<string, number>; mode: 'harmonisation' | 'bareme'; source: Etendue | null }
  | { ok: false; refus: CodeDeRefus | 'echelle_manquante'; source?: Etendue };

/**
 * **La note sur 20 d'une épreuve, selon ce qu'on en sait** (0.13.6 ; Sadik,
 * 28 nov. 2026) — une règle, partout où la note sur 20 se calcule :
 *
 * - la fourchette entière (note minimale **et** maximale) → l'harmonisation ;
 * - l'une des deux manque → la note **ramenée au barème** (brute × 20 / barème) ;
 * - ni fourchette entière ni barème → refus `echelle_manquante` : l'écran
 *   demande d'en renseigner au moins un.
 */
export function notesSur20(copies: Copie[], echelle: Echelle): NotesSur20 {
  // **Les exceptions fixées à la main** (0.13.7) gardent leur note ; l'échelle se calcule sur les autres.
  // Une note décidée (0.13.8) vaut de même, sur une copie absente ou sans note brute.
  const fixees = copies.filter(estFixee);
  const libres = copies.filter((c) => !estFixee(c));
  const avecLesFixees = (notes: Map<string, number>) => {
    for (const c of fixees) notes.set(c.personneId, c.sur20Fixee!);
    return notes;
  };
  if (echelle.min !== null && echelle.max !== null) {
    // Toutes fixées : il n'y a plus rien à harmoniser, et rien n'est faux.
    if (fixees.length && !composees(libres).length) return { ok: true, notes: avecLesFixees(new Map()), mode: 'harmonisation', source: etendue(copies) };
    const h = harmoniser(libres, { min: echelle.min, max: echelle.max });
    return h.ok ? { ok: true, notes: avecLesFixees(h.notes), mode: 'harmonisation', source: h.source } : h;
  }
  if (echelle.bareme !== null && echelle.bareme > 0) {
    const notes = new Map<string, number>();
    for (const c of composees(libres)) notes.set(c.personneId, (c.valeur * 20) / echelle.bareme);
    return { ok: true, notes: avecLesFixees(notes), mode: 'bareme', source: etendue(copies) };
  }
  if (fixees.length && !composees(libres).length) return { ok: true, notes: avecLesFixees(new Map()), mode: 'bareme', source: etendue(copies) };
  return { ok: false, refus: 'echelle_manquante' };
}

/**
 * **Le rang d'une épreuve** (0.13.7) : sur les notes sur 20 quand elles se
 * calculent — une note fixée à la main peut changer l'ordre des notes brutes —,
 * sinon sur les notes brutes. Pur.
 */
export function rangsDeLEpreuve(copies: Copie[], sur20: NotesSur20): Map<string, number> {
  // Sans échelle, les notes brutes seules : une note décidée n'en a pas, elle attend.
  if (!sur20.ok) return rangs(copies);
  // Une note décidée classe l'absent et le dispensé (0.13.8) : il a une note, il a un rang.
  return rangs(copies.map((c) => (sur20.notes.has(c.personneId) ? { ...c, absent: false, valeur: sur20.notes.get(c.personneId)! } : { ...c, valeur: c.absent ? null : c.valeur })));
}

/** Un nombre lu en base ou saisi (`14,5`), ou rien. Pur. */
export const nombreOuRien = (v: string | number | null | undefined): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).trim().replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

/**
 * **Les rangs d'un jeu de copies.**
 *
 * Ex æquo : même rang, et le suivant saute d'autant — 1, 2, 2, 4. Les
 * départager demanderait un critère que personne n'a donné, et en inventer un
 * ferait décider l'application à la place du conseil.
 *
 * **Un absent n'a pas de rang** (règle 5) : il ne figure pas dans le résultat.
 *
 * L'harmonisation étant une application **croissante**, les rangs sont les
 * mêmes sur les notes brutes et sur les notes harmonisées. On les calcule donc
 * sur ce qu'on a, sans passer par l'échelle.
 *
 * **Le périmètre est celui de l'appelant** : le rang d'un DS se compte sur
 * l'épreuve, celui d'un bulletin sur les classes du conseil (règle 15). Ce ne
 * sont pas les mêmes nombres et ils ne se recopient pas.
 */
export function rangs(copies: Copie[]): Map<string, number> {
  const valables = composees(copies).sort((a, b) => b.valeur - a.valeur);
  const places = new Map<string, number>();

  let rang = 0;
  let precedente: number | null = null;

  valables.forEach((c, index) => {
    if (precedente === null || c.valeur !== precedente) {
      rang = index + 1;
      precedente = c.valeur;
    }
    places.set(c.personneId, rang);
  });

  return places;
}

/** Ce qu'un devoir pèse, et ce que l'élève y a obtenu. */
export interface Pesee {
  /** La note **sur 20**, harmonisée ou non selon ce que l'appelant a choisi. */
  note: number;
  coefficient: number;
}

/**
 * **La moyenne d'une matière** — la somme pondérée des devoirs, divisée par la
 * somme de leurs coefficients.
 *
 * **Un devoir absent ne figure pas dans la liste** : il sort du numérateur
 * *et* du dénominateur (règle 5). C'est à l'appelant de ne pas l'y mettre —
 * une note d'absence n'existe pas, il n'y a donc rien à filtrer ici.
 *
 * `null` quand il n'y a rien à moyenner : ce n'est pas zéro. Un élève sans
 * aucune note dans une matière n'a pas zéro de moyenne, il n'en a pas.
 */
export function moyenne(pesees: Pesee[]): number | null {
  const poids = pesees.reduce((s, p) => s + p.coefficient, 0);
  if (poids === 0) return null;

  return pesees.reduce((s, p) => s + p.note * p.coefficient, 0) / poids;
}

/**
 * Arrondi d'affichage, à deux décimales.
 *
 * **Il ne sert qu'à montrer.** Arrondir avant de moyenner ferait dériver le
 * résultat ; c'est pour cela que rien ici n'arrondit avant la fin, et que
 * cette fonction est à part.
 */
export const pourAfficher = (n: number): number => Math.round(n * 100) / 100;
