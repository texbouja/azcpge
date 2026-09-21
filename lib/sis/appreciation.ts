/**
 * **L'appréciation — ce qui s'écrit, et ce qui s'efface.**
 *
 * Pur : la règle qui décide si un texte peut entrer en base ne dépend ni de
 * la base ni de l'écran, et elle vaut identiquement pour les deux
 * appréciations (règle 24).
 */

/**
 * **Une appréciation vide n'existe pas.** Effacer le champ n'écrit pas une
 * chaîne vide : cela **retire la ligne**, comme effacer une note retire la
 * sienne (règle 9). Une ligne vide dirait « le professeur n'a rien à dire »,
 * ce qui est une appréciation — alors que l'absence de ligne dit « il n'a pas
 * encore écrit », ce qui est un état.
 *
 * **Le texte est du texte.** On coupe les blancs de bord — un espace tapé par
 * mégarde n'est pas un commentaire — et rien d'autre : ce que l'auteur a
 * écrit entre tel quel, sans balisage ni reformatage.
 */
export const LONGUEUR_MAXIMALE = 1000;

export type RefusDAppreciation = 'texte_trop_long';

export type Verdict =
  | { ok: true; action: 'poser'; texte: string }
  | { ok: true; action: 'retirer' }
  | { ok: false; refus: RefusDAppreciation; longueur: number };

/**
 * **Ce qu'il faut faire d'un texte reçu.**
 *
 * Trois issues, et elles se nomment : le poser, retirer la ligne, ou refuser.
 *
 * **La borne existe pour le bulletin.** Une appréciation est une colonne d'un
 * document paginé : au-delà d'un millier de caractères elle ne tient plus
 * dans sa case, et le découvrir à l'impression du trimestre serait le
 * découvrir trop tard. Le refus se nomme et dit la longueur — « trop long »
 * sans dire de combien oblige à tâtonner.
 */
export function examinerLAppreciation(recu: unknown): Verdict {
  const texte = typeof recu === 'string' ? recu.trim() : '';

  if (texte.length === 0) return { ok: true, action: 'retirer' };

  if (texte.length > LONGUEUR_MAXIMALE) {
    return { ok: false, refus: 'texte_trop_long', longueur: texte.length };
  }

  return { ok: true, action: 'poser', texte };
}
