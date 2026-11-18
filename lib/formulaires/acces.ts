/**
 * **Qui fait quoi d'un formulaire** (chantier 0.68).
 *
 * - Les formulaires du Mur : la direction (`tenir_le_mur`) et
 *   l'administration les écrivent et en lisent les résultats.
 * - Les quiz : le professeur, dans un cours qu'il enseigne ou une activité
 *   qu'il encadre (la règle des publications du LMS) ; seul l'auteur d'un
 *   quiz l'écrit ; la direction les lit tous, les essaie, en lit les
 *   résultats (0.68.2).
 * - Répondre : qui est de son public, une fois publié.
 * - Lire une catégorie du Mur (0.15.8) : une fonction (`mur_formulaires` /
 *   la catégorie) voit ses formulaires publiés et leurs résultats, sans les
 *   écrire.
 */
import type { Garde } from '@/lib/sis/garde';
import type { Acteur } from '@/lib/lms/acces';
import type { EcransAutorises } from '@/lib/sis/rbac';

export const CATEGORIES_DU_MUR = ['restauration'] as const;
export type CategorieDuMur = (typeof CATEGORIES_DU_MUR)[number];

const estAdmin = (g: Garde) => g.session.roles.includes('admin');

export function ecritAuMur(garde: Garde): boolean {
  return garde.peut('lms', 'tenir_le_mur') || estAdmin(garde);
}

/** Les catégories du Mur qu'une fonction lit (0.15.8) — lisible au navigateur. */
export function categoriesLues(ecrans: EcransAutorises | null | undefined): CategorieDuMur[] {
  return CATEGORIES_DU_MUR.filter((c) => !!ecrans?.mur_formulaires?.[c]);
}

/** Lit-il cette catégorie du Mur : formulaires publiés, résultats, export ? */
export function litLaCategorie(garde: Garde, categorie: string | null): boolean {
  if (!categorie) return false;
  return ecritAuMur(garde) || (categoriesLues(garde.session.ecrans) as string[]).includes(categorie);
}

/** Lit-il les résultats de ce formulaire : qui le gère, ou qui lit sa catégorie. */
export function litLesResultats(garde: Garde, f: { auteur: string; espace: string; categorie: string | null }): boolean {
  return gereLeFormulaire(garde, f) || (f.espace === 'mur' && litLaCategorie(garde, f.categorie));
}

/** Le professeur peut-il poser un quiz dans ce cours, ou cette activité ? */
export function poseUnQuiz(acteur: Acteur, ou: { classeId: string; matiereId: string } | { cohorteId: string }): boolean {
  if (!acteur.publier) return false;
  if ('cohorteId' in ou) return acteur.cohortes.animees.has(ou.cohorteId);
  return acteur.enseignes.some((c) => c.annee === acteur.anneeCourante && c.classeId === ou.classeId && c.matiereId === ou.matiereId);
}

/**
 * **Gère ce formulaire.**
 *
 * - Au Mur : son auteur, la direction (`tenir_le_mur`), l'administration.
 * - Au LMS (un quiz) : **seul son auteur l'écrit, le publie, le retire**
 *   (Sadik, 18 nov. 2026, 0.68.2). La direction (`consulter_tout`) et
 *   l'administration le **lisent**, comme tout contenu du LMS : sa
 *   définition, l'essai, les résultats ; rien qui l'écrive.
 */
export function gereLeFormulaire(garde: Garde, f: { auteur: string; espace: string }, { ecrire = false }: { ecrire?: boolean } = {}): boolean {
  const auteur = f.auteur.toLowerCase() === garde.adresse.toLowerCase();
  if (f.espace === 'mur') return auteur || estAdmin(garde) || garde.peut('lms', 'tenir_le_mur');
  if (auteur) return true;
  return !ecrire && (!!garde.session.ecrans.lms?.consulter_tout || estAdmin(garde));
}
