/**
 * **Le canal de session — ce qui manquait pour qu'une déconnexion se propage.**
 *
 * Dans une application dont la session *est* le cookie, se déconnecter d'un
 * onglet déconnecte les autres sans rien coordonner : le cookie disparaît, et
 * chacun s'en aperçoit à sa requête suivante. Bulwark n'est pas dans ce cas —
 * le navigateur détient les identifiants en mémoire de page et parle JMAP
 * directement au serveur de courrier. Supprimer le cookie ne désarme donc
 * aucun onglet ouvert : chacun continue, avec son client vivant.
 *
 * D'où ce canal. Il ne décide rien et ne connaît aucun store : il transporte
 * un message entre les onglets d'une même origine, et c'est tout.
 *
 * **Le repli n'est pas une coquetterie** : `BroadcastChannel` manque encore
 * sur quelques navigateurs, et une déconnexion qui ne se propage pas y serait
 * une faille, pas une dégradation. Une clé `localStorage` écrite puis
 * effacée déclenche un événement `storage` dans les *autres* onglets — le
 * même mécanisme que le rappel OAuth des plugins utilise déjà ici.
 */

const CANAL = 'bulwark-session';
const CLE_REPLI = 'bulwark.session.signal';

export interface MessageSession {
  /**
   * `logout` — la session est fermée ; `identite` — le compte de la session a
   * changé sous cet onglet (*Voir comme*, 0.15.1) : il se recharge.
   */
  type: 'logout' | 'identite';
  /** `all` — tous les comptes ; `account` — celui-là seulement. */
  scope: 'all' | 'account';
  accountId?: string;
  /** L'onglet émetteur, pour qu'il s'ignore lui-même. */
  origine: string;
}

/**
 * L'identité de cet onglet. Elle vit en mémoire : un rechargement en crée une
 * autre, ce qui est correct — un onglet rechargé est un nouveau destinataire.
 */
const ONGLET =
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;

export function idOnglet(): string {
  return ONGLET;
}

function canal(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;

  try {
    return new BroadcastChannel(CANAL);
  } catch {
    return null;
  }
}

/** Diffuse un message à tous les autres onglets de cette origine. */
export function diffuserSession(message: Omit<MessageSession, 'origine'>): void {
  if (typeof window === 'undefined') return;

  const complet: MessageSession = { ...message, origine: ONGLET };
  const c = canal();

  if (c) {
    try {
      c.postMessage(complet);
      c.close();
      return;
    } catch {
      /* on retombe sur le repli */
    }
  }

  // Repli : l'écriture réveille les autres onglets, l'effacement libère la
  // place pour le message suivant — deux déconnexions de suite doivent porter.
  try {
    localStorage.setItem(CLE_REPLI, JSON.stringify({ ...complet, t: Date.now() }));
    localStorage.removeItem(CLE_REPLI);
  } catch {
    /* stockage indisponible : il n'y a plus rien à tenter */
  }
}

/**
 * Écoute les messages des autres onglets. Rend la fonction qui débranche.
 * Les messages de cet onglet-ci sont ignorés : il a déjà fait le travail.
 */
export function ecouterSession(reagir: (message: MessageSession) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const recevoir = (message: unknown) => {
    if (!message || typeof message !== 'object') return;

    const m = message as Partial<MessageSession>;
    if ((m.type !== 'logout' && m.type !== 'identite') || m.origine === ONGLET) return;

    reagir({ type: m.type, scope: m.scope === 'account' ? 'account' : 'all', accountId: m.accountId, origine: m.origine! });
  };

  const c = canal();
  const surMessage = (evenement: MessageEvent) => recevoir(evenement.data);
  const surStockage = (evenement: StorageEvent) => {
    if (evenement.key !== CLE_REPLI || !evenement.newValue) return;

    try {
      recevoir(JSON.parse(evenement.newValue));
    } catch {
      /* message illisible : rien à en faire */
    }
  };

  c?.addEventListener('message', surMessage);
  window.addEventListener('storage', surStockage);

  return () => {
    c?.removeEventListener('message', surMessage);
    try { c?.close(); } catch { /* déjà fermé */ }
    window.removeEventListener('storage', surStockage);
  };
}
