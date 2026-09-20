/**
 * **Lire ce que l'écran des devoirs décide d'un devoir.**
 *
 * Deux choses, et elles ne viennent ni l'une ni l'autre de l'agenda :
 *
 * - le **coefficient**, ce que le devoir pèse dans la moyenne de sa matière.
 *   L'agenda programme du temps ; ce qui juge se règle là où l'on juge ;
 * - le **barème**, sur combien la copie a été notée. Il se décide avec le
 *   sujet, pas avec la date, et se saisit donc avec les notes. Il reste
 *   **purement informatif** : l'harmonisation lit les extrêmes effectifs de
 *   l'épreuve, jamais lui.
 *
 * La **matière** n'est pas ici : elle vit sur la période, connue dès la
 * programmation.
 */

export interface FaceJugee {
  /** `null` tant que les notes ne sont pas saisies. */
  bareme: string | null;
  coefficient: string;
  /**
   * La fourchette d'arrivée de l'harmonisation, sur 20. Les deux bornes vont
   * ensemble : une seule ne définit pas d'échelle.
   */
  noteMin20: string | null;
  noteMax20: string | null;
}

export type Lecture =
  | { ok: true; face: FaceJugee }
  | { ok: false; erreur: string; champs: string[] };

/**
 * Un nombre positif, écrit comme on l'écrit à la main — `20`, `20.5`, `20,5`.
 *
 * La virgule est acceptée parce qu'un francophone la tape ; la refuser au nom
 * du format ferait perdre une saisie juste.
 */
function nombrePositif(v: unknown): string | null {
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? String(v) : null;
  if (typeof v !== 'string') return null;

  const propre = v.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(propre)) return null;

  return Number(propre) > 0 ? propre : null;
}

const absent = (v: unknown) => v === undefined || v === null || v === '';

/** Un nombre entre 0 et 20 — la fourchette d'arrivée y vit, et nulle part ailleurs. */
function surVingt(v: unknown): string | null {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 && v <= 20 ? String(v) : null;
  if (typeof v !== 'string') return null;

  const propre = v.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(propre)) return null;

  const n = Number(propre);
  return n >= 0 && n <= 20 ? propre : null;
}

export function faceJugeeLisible(corps: Record<string, unknown>): Lecture {
  // Absent, il le reste : `null` dit « pas encore su », là où un 20 posé
  // d'office dirait « su, et c'est 20 ».
  const bareme = absent(corps.bareme) ? null : nombrePositif(corps.bareme);
  if (bareme === null && !absent(corps.bareme)) {
    return { ok: false, erreur: 'bareme_invalide', champs: ['bareme'] };
  }

  // Le coefficient a un défaut : un DS pèse une fois sauf avis contraire.
  const coefficient = absent(corps.coefficient) ? '1' : nombrePositif(corps.coefficient);
  if (!coefficient) return { ok: false, erreur: 'coefficient_invalide', champs: ['coefficient'] };

  /**
   * **Les deux bornes vont ensemble.** Une fourchette à moitié posée ne
   * définit pas d'échelle, et l'accepter laisserait une épreuve dans un état
   * où l'harmonisation échouerait sans qu'on sache pourquoi.
   */
  const videMin = absent(corps.noteMin20);
  const videMax = absent(corps.noteMax20);

  if (videMin !== videMax) {
    return { ok: false, erreur: 'fourchette_incomplete', champs: ['noteMin20', 'noteMax20'] };
  }

  if (videMin) return { ok: true, face: { bareme, coefficient, noteMin20: null, noteMax20: null } };

  const noteMin20 = surVingt(corps.noteMin20);
  const noteMax20 = surVingt(corps.noteMax20);

  if (noteMin20 === null || noteMax20 === null) {
    return { ok: false, erreur: 'fourchette_invalide', champs: ['noteMin20', 'noteMax20'] };
  }

  // Inversée ou plate, elle ne porte rien : le refus vaut mieux qu'une échelle
  // qui renverrait tout le monde à la même note.
  if (Number(noteMin20) >= Number(noteMax20)) {
    return { ok: false, erreur: 'fourchette_inversee', champs: ['noteMin20', 'noteMax20'] };
  }

  return { ok: true, face: { bareme, coefficient, noteMin20, noteMax20 } };
}
