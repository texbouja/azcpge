/**
 * **Les règles d'un fil** (chantier 0.23, lot 1) — pures : ce qu'un message
 * peut contenir, qui le corrige, ce qu'on lit d'un message masqué, la cadence
 * des avis. Qui lit, qui écrit et qui modère dépendent de l'objet : chaque
 * module le décide et le passe ici (`moderateur`).
 */

/** Un message tient en 4 000 caractères : un commentaire, pas un document. */
export const LONGUEUR_MAXIMALE = 4000;

/** Un avis par fil et par destinataire, une heure au moins entre deux. */
export const CADENCE_DES_AVIS_MS = 60 * 60 * 1000;

export type LectureDuTexte = { texte: string } | { raison: 'texte_vide' | 'texte_trop_long' };

/** Le texte tel qu'écrit, élagué de ses blancs de bord ; rien d'autre n'y touche. */
export function lireLeTexte(brut: unknown): LectureDuTexte {
  const texte = typeof brut === 'string' ? brut.replace(/\r\n?/g, '\n').trim() : '';
  if (!texte) return { raison: 'texte_vide' };
  if (texte.length > LONGUEUR_MAXIMALE) return { raison: 'texte_trop_long' };
  return { texte };
}

export interface MessageDeFil {
  id: string;
  auteur: string;
  texte: string;
  ecritLe: Date;
  corrigeLe: Date | null;
  masqueLe: Date | null;
}

/**
 * **L'auteur corrige son message tant que personne n'a écrit après lui** —
 * ensuite on lui a répondu, et changer ce qu'il disait changerait la réponse.
 * Un message masqué ne se corrige plus.
 */
export function peutCorriger(message: MessageDeFil, messages: MessageDeFil[], qui: string): boolean {
  if (message.auteur !== qui || message.masqueLe) return false;
  return !messages.some((m) => m.ecritLe > message.ecritLe && m.auteur !== qui);
}

/** Son auteur masque un message, et qui modère le fil ; une fois suffit. */
export const peutMasquer = (message: MessageDeFil, qui: string, moderateur: boolean) =>
  !message.masqueLe && (message.auteur === qui || moderateur);

/** Ce qu'on lit d'un message masqué : qu'il y en avait un, pas son texte. */
export const texteMontre = (message: MessageDeFil) => (message.masqueLe ? '' : message.texte);

/** Un avis part si aucun n'est parti vers ce destinataire depuis une heure. */
export const avisDu = (dernier: Date | null, maintenant: Date) =>
  !dernier || maintenant.getTime() - dernier.getTime() >= CADENCE_DES_AVIS_MS;

/**
 * **L'avis d'un commentaire** (0.34.5) : de quoi il parle, et le lien où le
 * lire — jamais son texte. Le commentaire s'écrit en Markdown, qu'un
 * lecteur de courrier montrerait brut ; et un texte parti par courrier ne se
 * corrige plus. Pur.
 */
export const avisDeCommentaire = (de: string, lien: string): { sujet: string; corps: string } => {
  const sujet = `Commentaire — ${de}`;
  return { sujet, corps: `${sujet}\n\n${lien}` };
};
