/**
 * **Une liste de nœuds tenue à jour par ses changements** (0.42.2) — ce que
 * `FileNode/changes` dit d'un compte, appliqué à la liste gardée, sans la
 * relire. Le Drive d'un professeur change à chaque enregistrement : relu en
 * entier à chaque fois, il faisait de *Partagés avec moi* une attente.
 *
 * Un dossier qui change, paraît ou disparaît peut changer ce que l'on voit
 * en dessous (un partage hérité) : la liste se relit alors (`null`). De même
 * pour un nœud dont le parent n'est pas connu — il n'est pas sous ce qu'on
 * garde. Pur.
 */
export interface NoeudGarde {
  id: string;
  parentId: string | null;
  blobId?: string | null;
}

export interface Changements {
  created: string[];
  updated: string[];
  destroyed: string[];
}

// Un dossier n'a pas de contenu (Stalwart : `file == null`).
const estDossier = (n: NoeudGarde) => n.blobId == null;

export function appliquerLesChangements<N extends NoeudGarde>(gardes: N[], changements: Changements, lus: N[]): N[] | null {
  const parId = new Map(gardes.map((n) => [n.id, n]));
  const relus = new Map(lus.map((n) => [n.id, n]));
  const touches = new Set([...changements.created, ...changements.updated]);

  for (const id of [...touches, ...changements.destroyed]) {
    const avant = parId.get(id);
    if (avant && estDossier(avant)) return null;
  }
  for (const n of lus) {
    if (estDossier(n)) return null;
    if (n.parentId !== null && !parId.has(n.parentId) && !relus.has(n.parentId)) return null;
  }

  for (const id of changements.destroyed) parId.delete(id);
  // Changé mais introuvable : hors de vue, ou détruit depuis.
  for (const id of touches) if (!relus.has(id)) parId.delete(id);
  for (const n of lus) parId.set(n.id, n);
  return [...parId.values()];
}
