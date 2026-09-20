import type { FaceMetier } from '@/lib/sis/devoir-en-base';

/**
 * **Lire la face métier d'un devoir dans une charge utile d'agenda.**
 *
 * L'agenda pose des événements ; quand l'un d'eux est de nature `devoir`, il
 * porte en plus une matière, un barème et un coefficient. Cette lecture est la
 * même à la création et à la correction — la tenir à un seul endroit évite que
 * les deux routes divergent sur ce qu'est un barème acceptable.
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

export function faceMetierLisible(corps: Record<string, unknown>): Lecture {
  const matiereId = typeof corps.matiereId === 'string' ? corps.matiereId.trim() : '';

  if (!matiereId) return { ok: false, erreur: 'matiere_manquante', champs: ['matiereId'] };

  const bareme = nombrePositif(corps.bareme);
  if (!bareme) return { ok: false, erreur: 'bareme_invalide', champs: ['bareme'] };

  // **Le coefficient a un défaut, le barème n'en a pas.** Un DS pèse une fois
  // sauf avis contraire, et c'est le cas courant ; mais « sur combien » ne se
  // devine pas, et supposer 20 rangerait un jour une copie sur 40 à moitié.
  const coefficient = corps.coefficient === undefined || corps.coefficient === null || corps.coefficient === ''
    ? '1'
    : nombrePositif(corps.coefficient);

  if (!coefficient) return { ok: false, erreur: 'coefficient_invalide', champs: ['coefficient'] };

  return { ok: true, face: { matiereId, bareme, coefficient } };
}
