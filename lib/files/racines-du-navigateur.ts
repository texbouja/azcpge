import { apiFetch } from '@/lib/browser-navigation';
import { getActiveAccountSlotHeaders } from '@/lib/auth/active-account-slot';
import type { FileNode, FileNodeRights } from '@/lib/jmap/types';
import type { RacinesDuCentre } from '@/lib/files/drive-du-centre';

/**
 * **Ce que *Files* lit du Drive du centre**, côté navigateur (chantier 0.42,
 * lot 2) : le socle nomme les racines (`/api/fichiers/racines`), *Files* ne
 * lit que leurs sous-arbres, et les dossiers au-dessus s'y ajoutent pour les
 * ranger — on les traverse, rien ne s'y écrit. La réponse se garde une
 * minute ; sans elle, le compte se lit comme avant.
 */
const LECTURE: FileNodeRights = { mayRead: true, mayAddChildren: false, mayRename: false, mayDelete: false, mayModifyContent: false, mayShare: false };
const DUREE = 60_000;
let garde: { racines: RacinesDuCentre; jusqua: number } | null = null;
// **Une seule demande en vol** (0.42.2) : *Files* lit tous les comptes à la fois, et chacun
// demandait les racines — vingt appels au premier chargement d'un élève, servis l'un après l'autre.
let enVol: Promise<RacinesDuCentre | null> | null = null;

export function racinesDuCentre(): Promise<RacinesDuCentre | null> {
  if (garde && garde.jusqua > Date.now()) return Promise.resolve(garde.racines);
  enVol ??= (async () => {
    try {
      const r = await apiFetch('/api/fichiers/racines', { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return null;
      const racines = (await r.json()) as RacinesDuCentre;
      garde = { racines, jusqua: Date.now() + DUREE };
      return racines;
    } catch {
      return null;
    } finally {
      enVol = null;
    }
  })();
  return enVol;
}

/** Les dossiers au-dessus des racines, en nœuds du compte (`compte:nœud`). */
export function ancetresDuCentre(r: RacinesDuCentre, compte: string, nom: string): FileNode[] {
  const prefixe = `${compte}:`;
  return r.ancetres.map((a) => ({
    id: prefixe + a.id,
    parentId: a.parentId == null ? null : prefixe + a.parentId,
    name: a.name,
    type: 'd',
    blobId: null,
    size: 0,
    created: '',
    modified: '',
    myRights: LECTURE,
    shareWith: null,
    isShared: true,
    accountId: compte,
    accountName: nom,
  }));
}
