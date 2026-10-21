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
  reponseA?: string | null;
}

/**
 * **Le début d'un message, pour le rappel d'une réponse** (0.23.1) : une
 * ligne, sans balisage ni formule, coupée au mot. Pur.
 */
export function extrait(texte: string, longueur = 90): string {
  const plat = texte
    .replace(/\$\$[\s\S]*?\$\$|\$[^$\n]*\$/g, '…')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (plat.length <= longueur) return plat;
  const coupe = plat.slice(0, longueur);
  return `${coupe.slice(0, coupe.lastIndexOf(' ') > longueur / 2 ? coupe.lastIndexOf(' ') : longueur)}…`;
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
export const avisDeCommentaire = (de: string, lien: string): { sujet: string; corps: string } => avisDuFil('commentaire', de, lien);

/** Pourquoi une personne est avisée d'un message : la raison la plus forte l'emporte. */
export type RaisonDAvis = 'mention' | 'reponse' | 'commentaire';

const SUJETS: Record<RaisonDAvis, string> = { mention: 'Mention', reponse: 'Réponse', commentaire: 'Commentaire' };

/** L'avis d'un message, selon sa raison (0.23.1) : de quoi il parle, et le lien, jamais le texte. Pur. */
export const avisDuFil = (raison: RaisonDAvis, de: string, lien: string): { sujet: string; corps: string } => {
  const sujet = `${SUJETS[raison]} — ${de}`;
  return { sujet, corps: `${sujet}\n\n${lien}` };
};

/**
 * **Qui aviser d'un message, et pourquoi** (0.23.1) : les personnes citées,
 * celle à qui l'on répond, puis l'auteur de l'objet — une fois chacune, sous
 * la raison la plus forte, et jamais qui écrit. Pur.
 */
export function destinatairesDuMessage({ ecrivain, auteurs, reponduA, cites }: { ecrivain: string; auteurs: string[]; reponduA: string | null; cites: string[] }): Array<{ destinataire: string; raison: RaisonDAvis }> {
  const vus = new Map<string, RaisonDAvis>();
  const poser = (adresses: Array<string | null>, raison: RaisonDAvis) => {
    for (const a of adresses) {
      const d = a?.trim().toLowerCase();
      if (d && d !== ecrivain.trim().toLowerCase() && !vus.has(d)) vus.set(d, raison);
    }
  };
  poser(cites, 'mention');
  poser([reponduA], 'reponse');
  poser(auteurs, 'commentaire');
  return [...vus].map(([destinataire, raison]) => ({ destinataire, raison }));
}
