import { and, asc, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { lmsDossiers, lmsMurFichiers } from '@/db/schema';
import { FORMATS_DE_PIECE } from '@/lib/files/formats';
import { creer, lireNoeuds, nomPourLeDrive, supprimer, TOUT } from '@/lib/lms/fichiers';
import { principaux } from '@/lib/lms/publications';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import { droitsDesTaches } from '@/lib/mur/droits-des-taches';
import { comptePersonnel, exigerLaPlace } from '@/lib/sis/quota';
import { downloadFileBlob, uploadFileBlob } from '@/lib/wopi/files';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';

type Base = ReturnType<typeof baseSis>;

/**
 * **Les fichiers du Mur** (chantier 0.66) — ceux d'une annonce, d'un article
 * ou d'un tutoriel. Rangés dans le compte `lms`, sous la racine *Mur*, au nom
 * du compte des tâches ; servis par le socle, après ses règles de lecture
 * (`app/api/lms/{mur,blog}/[id]/fichiers`) : aucun partage par dossier, les
 * règles d'accès ne se dédoublent pas.
 *
 * Le fichier se lit avec la session de qui le dépose — de son appareil, après
 * le téléversement ordinaire, ou de *Fichiers* — puis se range dans `lms` : une
 * copie, comptée au quota de qui l'a déposé.
 */
export type GenreDObjet = 'annonce' | 'article';
export interface Objet {
  genre: GenreDObjet;
  id: string;
}

export interface FichierDuMur {
  id: string;
  nom: string;
  type: string;
  taille: number;
  illustration: boolean;
}

/** Le repère du texte qui place l'illustration : `![[illustration]]`. */
export const REPERE_D_ILLUSTRATION = 'illustration';

/** Les formats admis : ceux des pièces de publications, et le SVG des figures. */
export const FORMATS_DU_MUR: readonly string[] = [...FORMATS_DE_PIECE, 'svg'];
export const TAILLE_MAX = 25 * 1024 * 1024;
export const FICHIERS_MAX = 30;

export class FichierRefuse extends Error {
  constructor(
    message: string,
    readonly code: 'format' | 'taille' | 'nombre' | 'introuvable' | 'lms_absent' | 'nom'
  ) {
    super(message);
    this.name = 'FichierRefuse';
  }
}

const extension = (nom: string) => /\.([A-Za-z0-9]+)$/.exec(nom)?.[1]?.toLowerCase() ?? '';

/** Le type d'un fichier, tiré de son extension — jamais de ce que déclare le navigateur. */
const TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  odt: 'application/vnd.oasis.opendocument.text',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  odp: 'application/vnd.oasis.opendocument.presentation'
};
export const typeDuNom = (nom: string) => TYPES[extension(nom)] ?? 'application/octet-stream';
export const estUneImage = (nom: string) => ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(extension(nom));

/**
 * **Le nom d'un fichier joint**, tel que le texte l'appellera par `![[nom]]` :
 * sans crochets, barre ni dièse (que `![[…]]` ne lirait pas), ni barre
 * oblique ; une extension admise. Pur.
 */
export function nomDuFichier(voulu: string): string | null {
  const nom = voulu
    .normalize('NFC')
    .replace(/[[\]|#/\\\n\r\t]+/g, '-')
    .trim()
    .slice(0, 120);
  if (!nom || nom === REPERE_D_ILLUSTRATION || !FORMATS_DU_MUR.includes(extension(nom))) return null;
  return nom;
}

const colonne = (genre: GenreDObjet) => (genre === 'annonce' ? lmsMurFichiers.annonceId : lmsMurFichiers.articleId);

/** Les fichiers d'une publication, dans l'ordre où ils ont été déposés. */
export async function lesFichiers(base: Base, objet: Objet): Promise<FichierDuMur[]> {
  return base
    .select({ id: lmsMurFichiers.id, nom: lmsMurFichiers.nom, type: lmsMurFichiers.type, taille: lmsMurFichiers.taille, illustration: lmsMurFichiers.illustration })
    .from(lmsMurFichiers)
    .where(eq(colonne(objet.genre), objet.id))
    .orderBy(asc(lmsMurFichiers.deposeLe), asc(lmsMurFichiers.nom));
}

/** L'illustration de chaque publication, s'il y en a une : son nom. */
export async function lesIllustrations(base: Base, genre: GenreDObjet, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const col = colonne(genre);
  const lignes = await base
    .select({ objet: col, nom: lmsMurFichiers.nom })
    .from(lmsMurFichiers)
    .where(and(inArray(col, ids), eq(lmsMurFichiers.illustration, true)));
  return new Map(lignes.filter((l) => l.objet).map((l) => [l.objet as string, l.nom]));
}

// — Le compte `lms`, au nom du compte des tâches ——————————————————————————

interface Acces {
  creds: StalwartCredentials;
  lms: string;
}
let lmsConnu: string | null = null;

async function lAcces(): Promise<Acces> {
  const creds = await droitsDesTaches('mur:fichiers');
  if (!creds) throw new FichierRefuse('Le compte des tâches manque.', 'lms_absent');
  lmsConnu ??= await trouverLeCompteLms(creds, creds.username.split('@')[1] ?? '');
  if (!lmsConnu) throw new FichierRefuse('Le compte lms est introuvable.', 'lms_absent');
  return { creds, lms: lmsConnu };
}

/** Un dossier tenu dans `lms_dossiers` par sa clé, créé s'il manque : la racine *Mur*, puis celui d'une publication. */
async function dossier(base: Base, a: Acces, cle: string, nom: string, parentId: string | null): Promise<string> {
  const [l] = await base.select({ noeud: lmsDossiers.noeud }).from(lmsDossiers).where(eq(lmsDossiers.cle, cle)).limit(1);
  if (l && (await lireNoeuds(a.creds, a.lms, [l.noeud])).length) return l.noeud;
  // La racine porte le titulaire en entier, comme les autres racines du Mur (0.38).
  let shareWith: Record<string, typeof TOUT> | undefined;
  if (parentId === null) {
    const moi = a.creds.username.toLowerCase();
    const titulaire = (await principaux(a.creds, [moi])).get(moi);
    if (titulaire) shareWith = { [titulaire]: TOUT };
  }
  const [noeud] = await creer(a.creds, a.lms, [{ name: nom, parentId, shareWith }]);
  await base.insert(lmsDossiers).values({ cle, noeud }).onConflictDoUpdate({ target: lmsDossiers.cle, set: { noeud } });
  return noeud;
}

const dossierDe = async (base: Base, a: Acces, objet: Objet) =>
  dossier(base, a, `mur-fichiers:${objet.genre}:${objet.id}`, `${objet.genre}-${objet.id}`, await dossier(base, a, 'mur-fichiers:racine', 'Mur', null));

// — Les gestes de l'auteur —————————————————————————————————————————————————

export interface Depot {
  /** Le blob, dans un compte que lit qui dépose ; son compte personnel s'il n'est pas dit. */
  compte?: string;
  blobId: string;
  nom: string;
  type: string;
}

/**
 * **Déposer des fichiers** : lus avec la session de qui dépose, rangés dans
 * `lms`. Le quota d'abord, pour tous ensemble ; un nom déjà pris dans la
 * publication remplace l'ancien fichier.
 */
export async function deposer(base: Base, auteur: StalwartCredentials, objet: Objet, depots: Depot[]): Promise<FichierDuMur[]> {
  if (!depots.length) return [];
  const presents = await lesFichiers(base, objet);
  if (presents.length + depots.length > FICHIERS_MAX) throw new FichierRefuse(`Au plus ${FICHIERS_MAX} fichiers.`, 'nombre');
  const personnel = await comptePersonnel(auteur);

  // Lus d'abord, tous : un refus ne laisse rien à moitié posé.
  const lus: Array<{ nom: string; type: string; octets: ArrayBuffer }> = [];
  for (const d of depots) {
    const nom = nomDuFichier(d.nom);
    if (!nom) throw new FichierRefuse(`Format non admis : ${d.nom}`, 'format');
    const compte = d.compte ?? personnel;
    if (!compte) throw new FichierRefuse('Compte introuvable.', 'introuvable');
    const r = await downloadFileBlob(auteur, compte, d.blobId, nom, d.type);
    if (!r.ok) throw new FichierRefuse(`Fichier illisible : ${nom}`, 'introuvable');
    const octets = await r.arrayBuffer();
    if (octets.byteLength > TAILLE_MAX) throw new FichierRefuse(`${nom} dépasse ${TAILLE_MAX / 1024 / 1024} Mo.`, 'taille');
    lus.push({ nom, type: typeDuNom(nom), octets });
  }
  await exigerLaPlace(auteur, base, lus.reduce((s, f) => s + f.octets.byteLength, 0), 'mur');

  const a = await lAcces();
  const parent = await dossierDe(base, a, objet);
  const poses: FichierDuMur[] = [];
  for (const f of lus) {
    const remplace = presents.find((p) => p.nom === f.nom);
    const { blobId } = await uploadFileBlob(a.creds, a.lms, f.octets, f.type);
    if (remplace) await retirer(base, objet, [remplace.id]);
    const [noeud] = await creer(a.creds, a.lms, [{ name: nomPourLeDrive(f.nom), parentId: parent, blobId, type: f.type }]);
    const id = crypto.randomUUID();
    await base.insert(lmsMurFichiers).values({
      id,
      ...(objet.genre === 'annonce' ? { annonceId: objet.id } : { articleId: objet.id }),
      nom: f.nom,
      noeud,
      type: f.type,
      taille: f.octets.byteLength,
      deposePar: auteur.username.toLowerCase(),
      illustration: remplace?.illustration ?? false
    });
    poses.push({ id, nom: f.nom, type: f.type, taille: f.octets.byteLength, illustration: remplace?.illustration ?? false });
  }
  return poses;
}

/** Retire des fichiers : leurs nœuds dans `lms`, puis leurs lignes. */
export async function retirer(base: Base, objet: Objet, ids: string[]): Promise<void> {
  if (!ids.length) return;
  const lignes = await base
    .select({ id: lmsMurFichiers.id, noeud: lmsMurFichiers.noeud })
    .from(lmsMurFichiers)
    .where(and(eq(colonne(objet.genre), objet.id), inArray(lmsMurFichiers.id, ids)));
  if (!lignes.length) return;
  const a = await lAcces();
  await supprimer(a.creds, a.lms, lignes.map((l) => l.noeud));
  await base.delete(lmsMurFichiers).where(inArray(lmsMurFichiers.id, lignes.map((l) => l.id)));
}

/** **L'illustration** : un fichier joint, une image — ou aucune. */
export async function designerLIllustration(base: Base, objet: Objet, nom: string | null): Promise<void> {
  const col = colonne(objet.genre);
  if (nom !== null && !estUneImage(nom)) throw new FichierRefuse('L’illustration est une image.', 'format');
  await base.transaction(async (tx) => {
    await tx.update(lmsMurFichiers).set({ illustration: false }).where(and(eq(col, objet.id), eq(lmsMurFichiers.illustration, true)));
    if (nom !== null) await tx.update(lmsMurFichiers).set({ illustration: true }).where(and(eq(col, objet.id), eq(lmsMurFichiers.nom, nom)));
  });
}

// — La lecture ——————————————————————————————————————————————————————————

/** Le contenu d'un fichier joint, par son nom ; `illustration` désigne l'illustration. Nul s'il n'existe pas. */
export async function lireLeFichier(base: Base, objet: Objet, nom: string): Promise<{ nom: string; type: string; octets: ArrayBuffer } | null> {
  const col = colonne(objet.genre);
  const [f] = await base
    .select({ nom: lmsMurFichiers.nom, type: lmsMurFichiers.type, noeud: lmsMurFichiers.noeud })
    .from(lmsMurFichiers)
    .where(and(eq(col, objet.id), nom === REPERE_D_ILLUSTRATION ? eq(lmsMurFichiers.illustration, true) : eq(lmsMurFichiers.nom, nom)))
    .limit(1);
  if (!f) return null;
  const a = await lAcces();
  const [n] = await lireNoeuds(a.creds, a.lms, [f.noeud]);
  if (!n?.blobId) return null;
  const r = await downloadFileBlob(a.creds, a.lms, n.blobId, f.nom, f.type);
  if (!r.ok) return null;
  return { nom: f.nom, type: f.type, octets: await r.arrayBuffer() };
}
