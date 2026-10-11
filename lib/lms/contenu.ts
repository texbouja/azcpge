import type { Acteur } from '@/lib/lms/acces';
import { creer, nomLibre, tousLesNoeuds, type Noeud } from '@/lib/lms/fichiers';
import { piecesDuTexte } from '@/lib/lms/enonces';
import type { Depose } from '@/lib/lms/depot';
import { comptePersonnel } from '@/lib/sis/quota';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import { downloadFileBlob, updateFileNodeBlob, uploadFileBlob } from '@/lib/wopi/files';
import type { PieceTypst } from '@/lib/sis/planche';

/**
 * **Le contenu d'un créateur** (chantier 0.32, 0.32.9) — les documents des
 * éditeurs : tous les `.md` que *Files* lui montre, les siens et ceux qu'on
 * lui partage, lus et écrits en son nom, directement par JMAP. Ses images
 * sont les fichiers de son dossier, appelées `![[figure.png]]`. `Contenu/`
 * reste sa maison : les documents neufs y naissent, la banque y vit.
 *
 * `Contenu/Banque/` porte la banque de planches du colleur (0.30 revu).
 */
export const DOSSIER = 'Contenu';
export const BANQUE = 'Banque';
const MD = /\.md$/i;

export class ContenuRefuse extends Error {
  constructor(readonly code: 'compte_absent' | 'introuvable' | 'nom_invalide' | 'lecture_seule') {
    super(code);
    this.name = 'ContenuRefuse';
  }
}

export interface Document {
  id: string;
  nom: string;
  /** Le dossier, depuis `Contenu/` : `''`, `Banque`, `Banque/Algèbre`… */
  chemin: string;
  parentId: string;
}

/**
 * **Les Files de qui agit, et ce qu'ils portent** (0.32.9) : son compte, et
 * ceux qui lui partagent des fichiers — tout ce que *Files* lui montre. Un
 * nœud d'un autre compte se nomme `compte:nœud`, comme dans *Files* : les
 * identifiants JMAP ne portent jamais `:`.
 */
export interface Files {
  /** Son compte. */
  compte: string;
  noeuds: Noeud[];
  /** `Contenu/` de son compte, créé s'il manque : la maison des documents neufs, et la banque. */
  racine: string;
  /** Le nom de chaque compte partagé, pour le chemin (`Partagés/<nom>/…`). */
  comptes: Map<string, string>;
}

/** Le segment des fichiers partagés, en tête de leur chemin. */
export const PARTAGES = 'Partagés';

/** Le compte d'un nœud, et son identifiant dans ce compte. */
export function reel(f: Files, id: string): { compte: string; id: string } {
  const i = id.indexOf(':');
  return i < 0 ? { compte: f.compte, id } : { compte: id.slice(0, i), id: id.slice(i + 1) };
}

const nomme = (compte: string, id: string | null) => (id === null ? null : `${compte}:${id}`);

export async function lesFiles(acteur: Acteur): Promise<Files> {
  const compte = await comptePersonnel(acteur.creds);
  if (!compte) throw new ContenuRefuse('compte_absent');
  const [noeuds, partages] = await Promise.all([tousLesNoeuds(acteur.creds, compte), comptesPartages(acteur, compte)]);
  let racine = noeuds.find((n) => n.parentId === null && n.name === DOSSIER && !n.blobId)?.id;
  if (!racine) {
    [racine] = await creer(acteur.creds, compte, [{ name: DOSSIER, parentId: null }]);
    noeuds.push({ id: racine, name: DOSSIER, parentId: null });
  }
  // Les comptes qui partagent : chaque nœud, renommé `compte:nœud`. Un compte qui ne se lit pas est passé.
  const lus = await Promise.all(
    [...partages.keys()].map((c) =>
      tousLesNoeuds(acteur.creds, c)
        .then((l) => l.map((n) => ({ ...n, id: `${c}:${n.id}`, parentId: nomme(c, n.parentId) })))
        .catch(() => [] as Noeud[])
    )
  );
  return { compte, noeuds: [...noeuds, ...lus.flat()], racine, comptes: partages };
}

/** Les comptes, autres que le sien, où il peut lire des fichiers. */
async function comptesPartages(acteur: Acteur, sien: string): Promise<Map<string, string>> {
  const session = await fetchJmapSession(acteur.creds.serverUrl, acteur.creds.authHeader, { trusted: acteur.creds.trusted });
  const comptes = new Map<string, string>();
  for (const [id, a] of Object.entries((session?.accounts ?? {}) as Record<string, { name?: string; accountCapabilities?: Record<string, unknown> }>)) {
    if (id !== sien && a.accountCapabilities?.['urn:ietf:params:jmap:filenode'] !== undefined) comptes.set(id, a.name ?? id);
  }
  return comptes;
}

/** Le dossier d'un nœud depuis la racine de *Fichiers* : `Contenu/Cours`, `Partagés/lms/…`. */
function cheminDe(f: Files, parentId: string | null): string | null {
  const morceaux: string[] = [];
  let id = parentId;
  for (let garde = 0; id && garde < 48; garde++) {
    const n = f.noeuds.find((x) => x.id === id);
    if (!n) return null;
    morceaux.push(n.name);
    id = n.parentId;
  }
  if (id) return null;
  const c = parentId ? reel(f, parentId).compte : f.compte;
  if (c !== f.compte) morceaux.push(f.comptes.get(c) ?? c, PARTAGES);
  return morceaux.reverse().join('/');
}

/** Le dossier `Contenu/<sous>`, créé s'il manque. */
export async function sousDossier(acteur: Acteur, f: Files, sous: string): Promise<string> {
  const present = f.noeuds.find((n) => n.parentId === f.racine && n.name === sous && !n.blobId);
  if (present) return present.id;
  const [id] = await creer(acteur.creds, f.compte, [{ name: sous, parentId: f.racine }]);
  f.noeuds.push({ id, name: sous, parentId: f.racine });
  return id;
}

/** **Les documents** : tous les `.md` que *Files* montre (0.32.9), les siens et ceux qu'on lui partage. */
export function documentsDe(f: Files): Document[] {
  return f.noeuds
    .filter((n) => n.blobId && MD.test(n.name))
    .flatMap((n) => {
      const chemin = cheminDe(f, n.parentId);
      return chemin === null ? [] : [{ id: n.id, nom: n.name, chemin, parentId: n.parentId! }];
    })
    .sort((a, b) => a.chemin.localeCompare(b.chemin, 'fr') || a.nom.localeCompare(b.nom, 'fr', { numeric: true }));
}

/** Les fichiers d'un dossier qui ne sont pas des documents : ce qu'un document y inclut. */
export function imagesDuDossier(f: Files, parentId: string): Noeud[] {
  return f.noeuds.filter((n) => n.parentId === parentId && n.blobId && !MD.test(n.name));
}

export function leDocument(f: Files, id: string): Document {
  const d = documentsDe(f).find((x) => x.id === id);
  if (!d) throw new ContenuRefuse('introuvable');
  return d;
}

export async function lireLeTexte(acteur: Acteur, f: Files, id: string): Promise<string> {
  const n = f.noeuds.find((x) => x.id === id);
  if (!n?.blobId) throw new ContenuRefuse('introuvable');
  const r = await downloadFileBlob(acteur.creds, reel(f, id).compte, n.blobId, n.name, n.type ?? 'text/markdown');
  if (!r.ok) throw new Error(`Le document ne se lit pas (${r.status}).`);
  return Buffer.from(await r.arrayBuffer()).toString('utf8');
}

const octetsDe = (texte: string) => new Uint8Array(Buffer.from(texte, 'utf8')).buffer;

/** Un nom de document : `.md` ajouté, ni `/` ni `\`, et libre dans son dossier. */
export function nomDeDocument(f: Files, parentId: string, voulu: string): string {
  const propre = voulu.replace(/[/\\]/g, '-').replace(/\s+/g, ' ').trim().replace(MD, '');
  if (!propre) throw new ContenuRefuse('nom_invalide');
  return nomLibre(f.noeuds, parentId, `${propre}.md`);
}

export async function creerLeDocument(acteur: Acteur, f: Files, parentId: string, nom: string, texte: string): Promise<Document> {
  const libre = nomDeDocument(f, parentId, nom);
  const ou = reel(f, parentId);
  const blob = await uploadFileBlob(acteur.creds, ou.compte, octetsDe(texte), 'text/markdown');
  const [cree] = await creer(acteur.creds, ou.compte, [{ name: libre, parentId: ou.id, blobId: blob.blobId, type: 'text/markdown' }]);
  const id = ou.compte === f.compte ? cree : `${ou.compte}:${cree}`;
  f.noeuds.push({ id, name: libre, parentId, blobId: blob.blobId, type: 'text/markdown' });
  return leDocument(f, id);
}

/** **Enregistrer** : un blob neuf, et le document qui le désigne. */
export async function enregistrerLeDocument(acteur: Acteur, f: Files, id: string, texte: string): Promise<void> {
  leDocument(f, id);
  const ou = reel(f, id);
  try {
    const blob = await uploadFileBlob(acteur.creds, ou.compte, octetsDe(texte), 'text/markdown');
    await updateFileNodeBlob(acteur.creds, ou.compte, ou.id, blob.blobId);
  } catch (e) {
    // Un document partagé en lecture : Stalwart refuse, l'éditeur le dit.
    if (ou.compte !== f.compte) throw new ContenuRefuse('lecture_seule');
    throw e;
  }
}

/** Déposer un fichier dans un dossier de `Contenu/` ; son nom y devient libre (`figure (2).png`). */
export async function deposerDansLeContenu(acteur: Acteur, f: Files, parentId: string, fichier: { nom: string; type: string; octets: Buffer }): Promise<Noeud> {
  const nom = nomLibre(f.noeuds, parentId, fichier.nom);
  const ou = reel(f, parentId);
  const blob = await uploadFileBlob(acteur.creds, ou.compte, new Uint8Array(fichier.octets).buffer, fichier.type || 'application/octet-stream');
  const [cree] = await creer(acteur.creds, ou.compte, [{ name: nom, parentId: ou.id, blobId: blob.blobId, type: fichier.type }]);
  const id = ou.compte === f.compte ? cree : `${ou.compte}:${cree}`;
  const n = { id, name: nom, parentId, blobId: blob.blobId, type: fichier.type, size: fichier.octets.length };
  f.noeuds.push(n);
  return n;
}

/**
 * **Le texte d'un document, en pièces pour Typst** : ses images sont les
 * fichiers de son dossier, lus dans les Files de qui compose.
 */
export async function piecesDuDocument(acteur: Acteur, f: Files, parentId: string, texte: string): Promise<{ pieces: PieceTypst[]; fichiers: Record<string, Buffer> } | null> {
  const ou = reel(f, parentId);
  const voisins: Depose[] = imagesDuDossier(f, parentId).map((n) => ({
    id: n.id,
    creneauId: '',
    semaine: '',
    nom: n.name,
    noeud: reel(f, n.id).id,
    type: n.type ?? '',
    taille: n.size ?? null,
    auteur: acteur.adresse,
    deposeLe: new Date()
  }));
  return piecesDuTexte(acteur, voisins, texte, {}, ou.compte);
}
