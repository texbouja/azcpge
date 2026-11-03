import type { FileNode, FileNodeRights } from '@/lib/jmap/types';

/**
 * ***Partagés avec moi*, rangé par propriétaire** (chantier 0.42, lot 4) —
 * comme un stockage en ligne : un dossier par compte qui me partage, et
 * dedans ce qu'il me partage, dossiers et fichiers seuls. On le traverse ;
 * rien ne s'y écrit.
 *
 * Son identifiant, `compte:~`, ne peut être celui d'un nœud : un identifiant
 * JMAP ne porte que `[A-Za-z0-9_-]`. Son nom fait l'adresse
 * (`/files/_partages/<nom>/…`) : sans espace ni point, comme les dossiers de
 * professeurs ; le nom affiché du compte l'accompagne.
 */
const LECTURE: FileNodeRights = { mayRead: true, mayAddChildren: false, mayRename: false, mayDelete: false, mayModifyContent: false, mayShare: false };

export const proprietaireDe = (compte: string) => `${compte}:~`;

/** Le nom d'adresse d'un compte : `prenom.nom@centre` → `prenom_nom` ; le Drive du centre, `centre`. */
export function nomDuProprietaire(nomDuCompte: string, centre: boolean): string {
  if (centre) return 'centre';
  return nomDuCompte.split('@')[0].replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'partage';
}

/** Les nœuds d'un compte partagé, ses racines rangées sous le dossier de leur propriétaire. */
export function rangerParProprietaire(compte: string, nomDuCompte: string, centre: boolean, noeuds: FileNode[]): FileNode[] {
  if (!noeuds.length) return noeuds;
  const id = proprietaireDe(compte);
  const presents = new Set(noeuds.map((n) => n.id));
  const dossier: FileNode = {
    id,
    parentId: null,
    name: nomDuProprietaire(nomDuCompte, centre),
    type: 'd',
    blobId: null,
    size: 0,
    created: '',
    modified: '',
    myRights: LECTURE,
    shareWith: null,
    isShared: true,
    accountId: compte,
    accountName: nomDuCompte,
  };
  return [dossier, ...noeuds.map((n) => (n.parentId == null || !presents.has(n.parentId) ? { ...n, parentId: id } : n))];
}
