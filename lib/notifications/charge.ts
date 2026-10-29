/**
 * **Ce qu'une notification emporte** (chantier 0.04.7, lot 2) — son titre,
 * son texte et son lien, chiffrés pour le seul navigateur. Le service worker
 * n'a rien à relire : la notification sonne quel que soit le compte ouvert
 * dans le navigateur (plan, C5).
 *
 * Fonction pure : la forme se teste sans service de push.
 */
import { cheminDuSite } from '@/lib/push-lien';

export interface Notification {
  titre: string;
  texte: string;
  /** La page que la notification ouvre : un chemin de ce site, jamais une autre origine. */
  lien?: string;
}

export interface Charge {
  kind: 'azcpge';
  titre: string;
  texte: string;
  lien: string | null;
  /** Le compte destinataire. */
  adresse: string;
  /** Présent quand le navigateur sert plusieurs comptes : la notification le nomme. */
  compte?: string;
  /** Une notification par compte et par sujet : la suivante remplace la précédente. */
  tag: string;
  /** La notification gardée (lot 3) : la toucher la marque lue. */
  id?: number;
}

export interface Contexte {
  origine: string;
  /** Le navigateur sert plusieurs comptes : la notification nomme le sien. */
  plusieurs?: boolean;
  sujet?: string;
  id?: number;
}

/** Web Push porte 4 Ko au plus, chiffrement compris : le texte se borne bien avant. */
const TITRE_MAX = 120;
const TEXTE_MAX = 1000;

export const borner = (s: string, max: number) => {
  const t = s.trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

/** Titre, texte et lien tels qu'ils se gardent et s'envoient : bornés, le lien réduit à un chemin du site. */
export function normaliser(n: Notification, origine: string): { titre: string; texte: string; lien: string | null } {
  return { titre: borner(n.titre, TITRE_MAX), texte: borner(n.texte, TEXTE_MAX), lien: n.lien ? cheminDuSite(n.lien, origine) : null };
}

export function charge(n: Notification, adresse: string, ctx: Contexte): Charge {
  const { titre, texte, lien } = normaliser(n, ctx.origine);
  return {
    kind: 'azcpge',
    titre,
    texte,
    lien,
    adresse,
    ...(ctx.plusieurs ? { compte: adresse } : {}),
    tag: `azcpge:${adresse}:${ctx.sujet ?? lien ?? 'avis'}`,
    ...(ctx.id !== undefined ? { id: ctx.id } : {})
  };
}
