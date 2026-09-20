import type { FaceMetier } from '@/lib/sis/devoir-en-base';

/**
 * **Lire la face métier d'un devoir dans une charge utile d'agenda.**
 *
 * L'agenda pose des événements ; quand l'un d'eux est de nature `devoir`, il
 * porte en plus une matière et un coefficient.
 *
 * **Le barème n'y est pas exigé** : il se décide avec le sujet, pas avec la
 * date, et un DS se programme des semaines à l'avance. L'imposer ici forçait à
 * inventer un 20 qui ne voulait rien dire et qu'on aurait oublié de corriger.
 * Il se saisit avec les notes, et il reste **purement informatif** —
 * l'harmonisation lit les extrêmes effectifs de l'épreuve, jamais lui.
 *
 * Cette lecture est la même à la création et à la correction : la tenir à un
 * seul endroit évite que les deux routes divergent.
 */

export type Lecture =
  | { ok: true; face: FaceMetier }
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

export function faceMetierLisible(corps: Record<string, unknown>): Lecture {
  const matiereId = typeof corps.matiereId === 'string' ? corps.matiereId.trim() : '';

  // **La matière, seule, est exigée.** C'est elle qui range le devoir dans une
  // colonne du bulletin ; sans elle il n'irait nulle part.
  if (!matiereId) return { ok: false, erreur: 'matiere_manquante', champs: ['matiereId'] };

  // Absent, il le reste : `null` dit « pas encore su », là où un 20 posé
  // d'office dirait « su, et c'est 20 ».
  const bareme = absent(corps.bareme) ? null : nombrePositif(corps.bareme);
  if (bareme === null && !absent(corps.bareme)) {
    return { ok: false, erreur: 'bareme_invalide', champs: ['bareme'] };
  }

  // Le coefficient, lui, a un défaut : un DS pèse une fois sauf avis
  // contraire, et c'est le cas courant.
  const coefficient = absent(corps.coefficient) ? '1' : nombrePositif(corps.coefficient);
  if (!coefficient) return { ok: false, erreur: 'coefficient_invalide', champs: ['coefficient'] };

  return { ok: true, face: { matiereId, bareme, coefficient } };
}
