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
}

/** Web Push porte 4 Ko au plus, chiffrement compris : le texte se borne bien avant. */
const TITRE_MAX = 120;
const TEXTE_MAX = 1000;

const borner = (s: string, max: number) => {
  const t = s.trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

export function charge(n: Notification, adresse: string, plusieurs: boolean, origine: string, tag?: string): Charge {
  const lien = n.lien ? cheminDuSite(n.lien, origine) : null;
  return {
    kind: 'azcpge',
    titre: borner(n.titre, TITRE_MAX),
    texte: borner(n.texte, TEXTE_MAX),
    lien,
    adresse,
    ...(plusieurs ? { compte: adresse } : {}),
    tag: `azcpge:${adresse}:${tag ?? lien ?? 'avis'}`
  };
}
