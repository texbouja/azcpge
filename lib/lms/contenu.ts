import type { Acteur } from '@/lib/lms/acces';
import { creer, nomLibre, tousLesNoeuds, type Noeud } from '@/lib/lms/fichiers';
import { piecesDuTexte } from '@/lib/lms/enonces';
import type { Depose } from '@/lib/lms/depot';
import { comptePersonnel } from '@/lib/sis/quota';
import { downloadFileBlob, updateFileNodeBlob, uploadFileBlob } from '@/lib/wopi/files';
import type { PieceTypst } from '@/lib/sis/planche';

/**
 * **Le contenu d'un créateur** (chantier 0.32) — les documents des
 * éditeurs, des `.md` rangés dans le dossier `Contenu/` de **ses** Files,
 * lus et écrits en son nom, directement par JMAP. Ses images sont les
 * fichiers de son dossier, appelées `![[figure.png]]`.
 *
 * `Contenu/Banque/` porte la banque de planches du colleur (0.30 revu).
 */
export const DOSSIER = 'Contenu';
export const BANQUE = 'Banque';
const MD = /\.md$/i;

export class ContenuRefuse extends Error {
  constructor(readonly code: 'compte_absent' | 'introuvable' | 'nom_invalide') {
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

/** Les Files de qui agit, et ce qu'ils portent. */
export interface Files {
  compte: string;
  noeuds: Noeud[];
  /** `Contenu/`, créé s'il manque. */
  racine: string;
}

export async function lesFiles(acteur: Acteur): Promise<Files> {
  const compte = await comptePersonnel(acteur.creds);
  if (!compte) throw new ContenuRefuse('compte_absent');
  const noeuds = await tousLesNoeuds(acteur.creds, compte);
  let racine = noeuds.find((n) => n.parentId === null && n.name === DOSSIER && !n.blobId)?.id;
  if (!racine) {
    [racine] = await creer(acteur.creds, compte, [{ name: DOSSIER, parentId: null }]);
    noeuds.push({ id: racine, name: DOSSIER, parentId: null });
  }
  return { compte, noeuds, racine };
}

/** Le dossier d'un nœud depuis `Contenu/` ; `null` s'il n'y est pas. */
function cheminDe(f: Files, parentId: string | null): string | null {
  const morceaux: string[] = [];
  for (let id = parentId, garde = 0; id && garde < 32; garde++) {
    if (id === f.racine) return morceaux.reverse().join('/');
    const n = f.noeuds.find((x) => x.id === id);
    if (!n) return null;
    morceaux.push(n.name);
    id = n.parentId;
  }
  return null;
}

/** Le dossier `Contenu/<sous>`, créé s'il manque. */
export async function sousDossier(acteur: Acteur, f: Files, sous: string): Promise<string> {
  const present = f.noeuds.find((n) => n.parentId === f.racine && n.name === sous && !n.blobId);
  if (present) return present.id;
  const [id] = await creer(acteur.creds, f.compte, [{ name: sous, parentId: f.racine }]);
  f.noeuds.push({ id, name: sous, parentId: f.racine });
  return id;
}

/** **Les documents** : les `.md` de `Contenu/`, sous-dossiers compris. */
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
  const r = await downloadFileBlob(acteur.creds, f.compte, n.blobId, n.name, n.type ?? 'text/markdown');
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
  const blob = await uploadFileBlob(acteur.creds, f.compte, octetsDe(texte), 'text/markdown');
  const [id] = await creer(acteur.creds, f.compte, [{ name: libre, parentId, blobId: blob.blobId, type: 'text/markdown' }]);
  f.noeuds.push({ id, name: libre, parentId, blobId: blob.blobId, type: 'text/markdown' });
  return leDocument(f, id);
}

/** **Enregistrer** : un blob neuf, et le document qui le désigne. */
export async function enregistrerLeDocument(acteur: Acteur, f: Files, id: string, texte: string): Promise<void> {
  leDocument(f, id);
  const blob = await uploadFileBlob(acteur.creds, f.compte, octetsDe(texte), 'text/markdown');
  await updateFileNodeBlob(acteur.creds, f.compte, id, blob.blobId);
}

/** Déposer un fichier dans un dossier de `Contenu/` ; son nom y devient libre (`figure (2).png`). */
export async function deposerDansLeContenu(acteur: Acteur, f: Files, parentId: string, fichier: { nom: string; type: string; octets: Buffer }): Promise<Noeud> {
  const nom = nomLibre(f.noeuds, parentId, fichier.nom);
  const blob = await uploadFileBlob(acteur.creds, f.compte, new Uint8Array(fichier.octets).buffer, fichier.type || 'application/octet-stream');
  const [id] = await creer(acteur.creds, f.compte, [{ name: nom, parentId, blobId: blob.blobId, type: fichier.type }]);
  const n = { id, name: nom, parentId, blobId: blob.blobId, type: fichier.type, size: fichier.octets.length };
  f.noeuds.push(n);
  return n;
}

/**
 * **Le texte d'un document, en pièces pour Typst** : ses images sont les
 * fichiers de son dossier, lus dans les Files de qui compose.
 */
export async function piecesDuDocument(acteur: Acteur, f: Files, parentId: string, texte: string): Promise<{ pieces: PieceTypst[]; fichiers: Record<string, Buffer> } | null> {
  const voisins: Depose[] = imagesDuDossier(f, parentId).map((n) => ({
    id: n.id,
    creneauId: '',
    semaine: '',
    nom: n.name,
    noeud: n.id,
    type: n.type ?? '',
    taille: n.size ?? null,
    auteur: acteur.adresse,
    deposeLe: new Date()
  }));
  return piecesDuTexte(acteur, voisins, texte, {}, f.compte);
}
