/**
 * **Le titre officiel d'un membre de l'administration.**
 *
 * Il se **déduit de la fonction**, il ne se saisit pas : le centre enregistre
 * déjà qui tient quelle fonction (`parametres.fonctions`), et une fonction qui
 * change doit emporter le titre avec elle. Un titre saisi à côté resterait en
 * place quand la fonction s'en va, et il faudrait un jour décider lequel des
 * deux ment — la même contradiction que celle écartée pour le statut d'un
 * élève au chantier 0.02.2.
 *
 * Deux titres pour deux fonctions, ceux que le centre a arrêtés. Ce module
 * **ne fabrique aucune hiérarchie** au-delà.
 */
import type { RoleMaison } from '@/lib/sis/fonctions';

const TITRES: Partial<Record<RoleMaison, string>> = {
  staff: 'Administration',
  superStaff: 'Direction pédagogique'
};

/**
 * Le titre porté par une fonction, ou `null` quand la fonction n'en porte
 * pas — enseigner ou étudier n'est pas un titre, c'est déjà dit par la grille
 * où l'on se trouve.
 */
export function titreDeLaFonction(role: RoleMaison | undefined): string | null {
  return (role && TITRES[role]) ?? null;
}
