import type { Acteur } from '@/lib/lms/acces';
import { creer, nomLibre, type Noeud } from '@/lib/lms/fichiers';
import { piecesDuTexte } from '@/lib/lms/enonces';
import type { Depose } from '@/lib/lms/depot';
import { cheminDe, FichiersIntrouvables, lesFichiersMontres, PARTAGES, reel, type FichiersMontres } from '@/lib/files/montres';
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
export interface Files extends FichiersMontres {
  /** `Contenu/` de son compte, créé s'il manque : la maison des documents neufs, et la banque. */
  racine: string;
}

export async function lesFiles(acteur: Acteur): Promise<Files> {
  const montres = await lesFichiersMontres(acteur.creds).catch((e) => {
    throw e instanceof FichiersIntrouvables ? new ContenuRefuse('compte_absent') : e;
  });
  const propres = montres.noeuds.filter((n) => !n.id.includes(':'));
  let racine = propres.find((n) => n.parentId === null && n.name === DOSSIER && !n.blobId)?.id;
  if (!racine) {
    [racine] = await creer(acteur.creds, montres.compte, [{ name: DOSSIER, parentId: null }]);
    montres.noeuds.push({ id: racine, name: DOSSIER, parentId: null });
  }
  return { ...montres, racine };
}

/** Le dossier `Contenu/<sous>`, créé s'il manque. */
export async function sousDossier(acteur: Acteur, f: Files, sous: string): Promise<string> {
  const present = f.noeuds.find((n) => n.parentId === f.racine && n.name === sous && !n.blobId);
  if (present) return present.id;
  const [id] = await creer(acteur.creds, f.compte, [{ name: sous, parentId: f.racine }]);
  f.noeuds.push({ id, name: sous, parentId: f.racine });
  return id;
}

export { PARTAGES, reel };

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
/**
 * **Seul le propriétaire écrit** (Sadik, 12 oct.) : un document, ou un
 * dossier, d'un autre compte se lit et ne s'écrit pas — partagé en lecture
 * comme en écriture. Sans versions ni règlement des conflits, deux
 * personnes qui enregistrent le même document s'écraseraient l'une l'autre.
 */
export const estASoi = (f: Files, id: string): boolean => reel(f, id).compte === f.compte;

export async function enregistrerLeDocument(acteur: Acteur, f: Files, id: string, texte: string, corrigeable = false): Promise<void> {
  leDocument(f, id);
  if (!estASoi(f, id) && !corrigeable) throw new ContenuRefuse('lecture_seule');
  const ou = reel(f, id);
  const blob = await uploadFileBlob(acteur.creds, ou.compte, octetsDe(texte), 'text/markdown');
  await updateFileNodeBlob(acteur.creds, ou.compte, ou.id, blob.blobId);
}

/** Déposer un fichier dans un dossier de `Contenu/` ; son nom y devient libre (`figure (2).png`). */
export async function deposerDansLeContenu(acteur: Acteur, f: Files, parentId: string, fichier: { nom: string; type: string; octets: Buffer }): Promise<Noeud> {
  if (!estASoi(f, parentId)) throw new ContenuRefuse('lecture_seule');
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
