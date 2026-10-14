import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import { comptePersonnel } from '@/lib/sis/quota';
import { tousLesNoeuds, type Noeud } from '@/lib/lms/fichiers';

/**
 * **Ce que *Files* montre à une personne** (0.32.9, rendu neutre en
 * 0.13.3) : son compte, et ceux qui lui partagent des fichiers. Un nœud d'un
 * autre compte se nomme `compte:nœud`, comme dans *Files* : les identifiants
 * JMAP ne portent jamais `:`.
 *
 * Aucun module ici, aucun effet de bord : les éditeurs du LMS y ajoutent
 * leur dossier `Contenu/` (`lib/lms/contenu.ts`), les imports y choisissent
 * un classeur (`lib/files/a-importer.ts`).
 */
export interface FichiersMontres {
  /** Son compte. */
  compte: string;
  noeuds: Noeud[];
  /** Le nom de chaque compte partagé, pour le chemin (`Partagés/<nom>/…`). */
  comptes: Map<string, string>;
}

/** Le segment des fichiers partagés, en tête de leur chemin. */
export const PARTAGES = 'Partagés';

export class FichiersIntrouvables extends Error {
  constructor() {
    super('Aucun compte de fichiers.');
    this.name = 'FichiersIntrouvables';
  }
}

/** Le compte d'un nœud, et son identifiant dans ce compte. */
export function reel(f: Pick<FichiersMontres, 'compte'>, id: string): { compte: string; id: string } {
  const i = id.indexOf(':');
  return i < 0 ? { compte: f.compte, id } : { compte: id.slice(0, i), id: id.slice(i + 1) };
}

const nomme = (compte: string, id: string | null) => (id === null ? null : `${compte}:${id}`);

export async function lesFichiersMontres(creds: StalwartCredentials): Promise<FichiersMontres> {
  const compte = await comptePersonnel(creds);
  if (!compte) throw new FichiersIntrouvables();
  const [noeuds, partages] = await Promise.all([tousLesNoeuds(creds, compte), comptesPartages(creds, compte)]);
  // Les comptes qui partagent : chaque nœud, renommé `compte:nœud`. Un compte qui ne se lit pas est passé.
  const lus = await Promise.all(
    [...partages.keys()].map((c) =>
      tousLesNoeuds(creds, c)
        .then((l) => l.map((n) => ({ ...n, id: `${c}:${n.id}`, parentId: nomme(c, n.parentId) })))
        .catch(() => [] as Noeud[])
    )
  );
  return { compte, noeuds: [...noeuds, ...lus.flat()], comptes: partages };
}

/** Les comptes, autres que le sien, où il peut lire des fichiers. */
async function comptesPartages(creds: StalwartCredentials, sien: string): Promise<Map<string, string>> {
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const comptes = new Map<string, string>();
  for (const [id, a] of Object.entries((session?.accounts ?? {}) as Record<string, { name?: string; accountCapabilities?: Record<string, unknown> }>)) {
    if (id !== sien && a.accountCapabilities?.['urn:ietf:params:jmap:filenode'] !== undefined) comptes.set(id, a.name ?? id);
  }
  return comptes;
}

/**
 * **Le dossier d'un nœud** depuis la racine de *Fichiers* : `Contenu/Cours`,
 * `Partagés/lms/…`, `''` à la racine. `compte` : celui du nœud, qui seul
 * dit, à la racine d'un compte partagé, que le chemin est `Partagés/<nom>`.
 *
 * **Un partage sans ses parents** (0.32.10) : un dossier partagé dont le
 * parent n'est pas lisible est une racine du partage — `Partagés/<nom>/
 * <dossier>`, comme *Files* le montre (`racinesPartagees`). Dans son propre
 * compte, une lignée perdue rend `null`, comme une lignée trop longue ou
 * qui boucle. Pur.
 */
export function cheminDe(f: FichiersMontres, parentId: string | null, compte?: string): string | null {
  const c = parentId ? reel(f, parentId).compte : compte ?? f.compte;
  const morceaux: string[] = [];
  let id = parentId;
  for (let garde = 0; id && garde < 48; garde++) {
    const n = f.noeuds.find((x) => x.id === id);
    if (!n) {
      if (c === f.compte) return null;
      id = null;
      break;
    }
    morceaux.push(n.name);
    id = n.parentId;
  }
  if (id) return null;
  if (c !== f.compte) morceaux.push(f.comptes.get(c) ?? c, PARTAGES);
  return morceaux.reverse().join('/');
}
