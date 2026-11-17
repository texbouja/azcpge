/**
 * **Qui fait quoi d'un formulaire** (chantier 0.68).
 *
 * - Les formulaires du Mur : la direction (`tenir_le_mur`) et
 *   l'administration les écrivent et en lisent les résultats.
 * - Les quiz : le professeur, dans un cours qu'il enseigne ou une activité
 *   qu'il encadre (la règle des publications du LMS) ; il lit les résultats
 *   des siens, la direction ceux de tous.
 * - Répondre : qui est de son public, une fois publié.
 */
import type { Garde } from '@/lib/sis/garde';
import type { Acteur } from '@/lib/lms/acces';

export const CATEGORIES_DU_MUR = ['restauration'] as const;
export type CategorieDuMur = (typeof CATEGORIES_DU_MUR)[number];

const estAdmin = (g: Garde) => g.session.roles.includes('admin');

export function ecritAuMur(garde: Garde): boolean {
  return garde.peut('lms', 'tenir_le_mur') || estAdmin(garde);
}

/** Le professeur peut-il poser un quiz dans ce cours, ou cette activité ? */
export function poseUnQuiz(acteur: Acteur, ou: { classeId: string; matiereId: string } | { cohorteId: string }): boolean {
  if (!acteur.publier) return false;
  if ('cohorteId' in ou) return acteur.cohortes.animees.has(ou.cohorteId);
  return acteur.enseignes.some((c) => c.annee === acteur.anneeCourante && c.classeId === ou.classeId && c.matiereId === ou.matiereId);
}

/**
 * Gère ce formulaire : son auteur ; au Mur, la direction ; et
 * l'administration, partout. Un quiz se **lit** aussi par la direction (ses
 * résultats), mais ne s'**écrit** que par son auteur.
 */
export function gereLeFormulaire(garde: Garde, f: { auteur: string; espace: string }, { ecrire = false }: { ecrire?: boolean } = {}): boolean {
  if (f.auteur.toLowerCase() === garde.adresse.toLowerCase() || estAdmin(garde)) return true;
  if (f.espace === 'mur') return garde.peut('lms', 'tenir_le_mur');
  return !ecrire && !!garde.session.ecrans.lms?.consulter_tout;
}
