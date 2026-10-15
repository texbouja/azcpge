/**
 * **Tous les nœuds d'un compte de fichiers, au-delà de la borne de Stalwart**
 * (chantier 0.41, lot 5 — d'après le correctif amont #1069, Bulwark 1.11).
 *
 * `FileNode/get { ids: null }` s'arrête à `maxObjectsInGet` (500) **sans le
 * dire** : Stalwart tronque, au contraire de la RFC 8620 (§ 5.1, qui veut
 * `requestTooLarge`). Une première page pleine compte donc comme tronquée :
 * les identifiants manquants viennent de `FileNode/query`, paginée (Stalwart
 * borne `limit` à son propre maximum : seule une page vide ou le total atteint
 * arrête), puis se lisent par lots de `maxObjectsInGet`, plusieurs lots par
 * requête. Un parent encore inconnu ensuite se lit par son identifiant.
 *
 * Pur : la requête et les bornes viennent de l'appelant.
 */
export type Appel = [string, Record<string, unknown>, string];
export type Reponse = [string, Record<string, unknown>, string];
export type Appeler = (appels: Appel[]) => Promise<Reponse[]>;

export interface Bornes {
  maxObjectsInGet: number;
  maxCallsInRequest: number;
}

/** Ce que Stalwart annonce par défaut, quand la session ne le dit pas. */
export const BORNES_PAR_DEFAUT: Bornes = { maxObjectsInGet: 500, maxCallsInRequest: 16 };

/** Les identifiants demandés par page de `FileNode/query` ; Stalwart les borne lui-même. */
const PAGE_DE_REQUETE = 5000;
/** La garde : jamais plus de nœuds parcourus pour un compte. */
const NOEUDS_MAX = 200_000;

interface AvecId {
  id: string;
  parentId?: string | null;
}

const enLots = <T>(liste: T[], taille: number): T[][] => {
  const lots: T[][] = [];
  for (let i = 0; i < liste.length; i += taille) lots.push(liste.slice(i, i + taille));
  return lots;
};

export class ListeIncomplete extends Error {
  constructor(
    readonly noeuds: number,
    cause: unknown
  ) {
    super(`La liste des fichiers s'arrête à ${noeuds} nœuds : ${cause instanceof Error ? cause.message : String(cause)}`);
    this.name = 'ListeIncomplete';
  }
}

/**
 * **Tous les nœuds** d'un compte, avec `proprietes`. Une liste qui ne se
 * complète pas rend ce qu'elle a lu, et `incomplete` le dit : un arbre partiel
 * vaut mieux qu'aucun, mais il ne passe pas sous silence.
 */
export async function lireTousLesNoeuds<N extends AvecId>(
  appeler: Appeler,
  accountId: string,
  proprietes: string[],
  bornes: Bornes = BORNES_PAR_DEFAUT
): Promise<{ noeuds: N[]; incomplete: ListeIncomplete | null }> {
  const [premiere] = await appeler([['FileNode/get', { accountId, ids: null, properties: proprietes }, 'g0']]);
  if (!premiere || premiere[0] !== 'FileNode/get') throw new Error(String(premiere?.[1]?.description ?? premiere?.[1]?.type ?? 'FileNode/get a échoué'));
  const page = ((premiere[1].list as N[] | undefined) ?? []).map((n) => ({ ...n, parentId: n.parentId ?? null }));
  if (page.length < bornes.maxObjectsInGet) return { noeuds: page, incomplete: null };

  const connus = new Map<string, N>(page.map((n) => [n.id, n]));
  const lireParIds = async (ids: string[]) => {
    const appels = enLots(ids, bornes.maxObjectsInGet).map((lot, i): Appel => ['FileNode/get', { accountId, ids: lot, properties: proprietes }, `g${i + 1}`]);
    for (const groupe of enLots(appels, Math.max(1, bornes.maxCallsInRequest))) {
      for (const r of await appeler(groupe)) {
        if (r[0] !== 'FileNode/get') throw new Error(String(r[1]?.description ?? r[1]?.type ?? 'FileNode/get a échoué'));
        for (const n of (r[1].list as N[] | undefined) ?? []) connus.set(n.id, { ...n, parentId: n.parentId ?? null });
      }
    }
  };

  try {
    const manquants = new Set<string>();
    for (let position = 0; position < NOEUDS_MAX; ) {
      const [q] = await appeler([['FileNode/query', { accountId, filter: {}, position, limit: PAGE_DE_REQUETE, calculateTotal: true }, 'q']]);
      if (!q || q[0] !== 'FileNode/query') throw new Error(String(q?.[1]?.description ?? q?.[1]?.type ?? 'FileNode/query a échoué'));
      const ids = (q[1].ids as string[] | undefined) ?? [];
      if (ids.length === 0) break;
      for (const id of ids) if (!connus.has(id)) manquants.add(id);
      position += ids.length;
      const total = q[1].total;
      if (typeof total === 'number' && position >= total) break;
    }
    await lireParIds([...manquants]);

    // Les dossiers que la requête aurait omis (Stalwart avant 0.16.6) : par leur identifiant, de proche en proche.
    const demandes = new Set<string>();
    for (;;) {
      const parents = new Set<string>();
      for (const n of connus.values()) if (n.parentId && !connus.has(n.parentId) && !demandes.has(n.parentId)) parents.add(n.parentId);
      if (parents.size === 0) break;
      for (const id of parents) demandes.add(id);
      await lireParIds([...parents]);
    }
    return { noeuds: [...connus.values()], incomplete: null };
  } catch (cause) {
    return { noeuds: [...connus.values()], incomplete: new ListeIncomplete(connus.size, cause) };
  }
}
