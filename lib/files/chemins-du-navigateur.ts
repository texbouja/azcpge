import { apiFetch } from '@/lib/browser-navigation';
import { getActiveAccountSlotHeaders } from '@/lib/auth/active-account-slot';
import type { FileNode, FileNodeRights } from '@/lib/jmap/types';
import type { Chemins } from '@/lib/files/chemins-partages';

/**
 * **Les dossiers qui mènent à ce qu'on me partage**, côté *Files* (chantier
 * 0.20.8) : le socle les nomme (`/api/fichiers/chemins`), et ils s'ajoutent
 * aux nœuds du compte partagé en dossiers qu'on traverse — rien ne s'y écrit,
 * rien ne s'y partage. Les portes d'entrée se retirent. Une réponse se garde
 * une minute : l'arbre se relit à chaque navigation.
 */
const LECTURE: FileNodeRights = { mayRead: true, mayAddChildren: false, mayRename: false, mayDelete: false, mayModifyContent: false, mayShare: false };
const DUREE = 60_000;
const gardes = new Map<string, { chemins: Chemins; jusqua: number }>();

async function demander(compte: string, ids: string[]): Promise<Chemins | null> {
  const cle = `${compte}|${ids.join(',')}`;
  const garde = gardes.get(cle);
  if (garde && garde.jusqua > Date.now()) return garde.chemins;
  try {
    const r = await apiFetch('/api/fichiers/chemins', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ compte, ids }),
    });
    if (!r.ok) return null;
    const chemins = (await r.json()) as Chemins;
    gardes.clear();
    gardes.set(cle, { chemins, jusqua: Date.now() + DUREE });
    return chemins;
  } catch {
    return null;
  }
}

/**
 * Les nœuds d'un compte partagé, tels que `JMAPClient` les nomme
 * (`compte:nœud`), complétés de leur chemin. Sans réponse, ils restent tels
 * quels.
 */
export async function completerLesChemins(compte: string, nom: string, noeuds: FileNode[]): Promise<FileNode[]> {
  const prefixe = `${compte}:`;
  const presents = new Set(noeuds.map((n) => n.id));
  const orphelins = noeuds.filter((n) => n.parentId != null && !presents.has(n.parentId)).map((n) => n.id.slice(prefixe.length));
  if (!orphelins.length) return noeuds;
  const chemins = await demander(compte, orphelins.sort());
  if (!chemins) return noeuds;
  const masques = new Set(chemins.masques.map((id) => prefixe + id));
  const ancetres: FileNode[] = chemins.ancetres.map((a) => ({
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
  return [...noeuds.filter((n) => !masques.has(n.id)), ...ancetres];
}
