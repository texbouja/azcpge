import { and, asc, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { lmsDossiers, lmsMurFichiers } from '@/db/schema';
import { estUneImage, FICHIERS_MAX, nomDuFichier, REPERE_D_ILLUSTRATION, TAILLE_MAX, typeDuNom } from '@/lib/lms/mur-fichiers-noms';
import { creer, lireNoeuds, nomPourLeDrive, supprimer, TOUT } from '@/lib/lms/fichiers';
import { principaux } from '@/lib/lms/publications';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import { droitsDesTaches } from '@/lib/mur/droits-des-taches';
import { comptePersonnel, exigerLaPlace } from '@/lib/sis/quota';
import { downloadFileBlob, uploadFileBlob } from '@/lib/wopi/files';
import { decouper } from '@/lib/sis/inclusions';
import { enoncesDuDepot } from '@/lib/lms/enonces';
import type { PieceTypst } from '@/lib/sis/planche';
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
export { estUneImage, FORMATS_DU_MUR, nomDuFichier, REPERE_D_ILLUSTRATION, typeDuNom } from '@/lib/lms/mur-fichiers-noms';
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

export class FichierRefuse extends Error {
  constructor(
    message: string,
    readonly code: 'format' | 'taille' | 'nombre' | 'introuvable' | 'lms_absent' | 'nom'
  ) {
    super(message);
    this.name = 'FichierRefuse';
  }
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

/** **Les fichiers de plusieurs publications**, d'une lecture : pour leurs cartes. */
export async function fichiersDes(base: Base, genre: GenreDObjet, ids: string[]): Promise<Map<string, { fichiers: Array<{ nom: string; taille: number }>; illustration: string | null }>> {
  const vues = new Map(ids.map((id) => [id, { fichiers: [] as Array<{ nom: string; taille: number }>, illustration: null as string | null }]));
  if (!ids.length) return vues;
  const col = colonne(genre);
  const lignes = await base
    .select({ objet: col, nom: lmsMurFichiers.nom, taille: lmsMurFichiers.taille, illustration: lmsMurFichiers.illustration })
    .from(lmsMurFichiers)
    .where(inArray(col, ids))
    .orderBy(asc(lmsMurFichiers.deposeLe), asc(lmsMurFichiers.nom));
  for (const l of lignes) {
    const v = l.objet ? vues.get(l.objet) : undefined;
    if (!v) continue;
    v.fichiers.push({ nom: l.nom, taille: l.taille });
    if (l.illustration) v.illustration = l.nom;
  }
  return vues;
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

export interface Acces {
  creds: StalwartCredentials;
  lms: string;
}
let lmsConnu: string | null = null;

/** Le compte `lms`, au nom du compte des tâches : les fichiers du Mur, et les copies des articles (0.36.2). */
export async function lAcces(): Promise<Acces> {
  const creds = await droitsDesTaches('mur:fichiers');
  if (!creds) throw new FichierRefuse('Le compte des tâches manque.', 'lms_absent');
  lmsConnu ??= await trouverLeCompteLms(creds, creds.username.split('@')[1] ?? '');
  if (!lmsConnu) throw new FichierRefuse('Le compte lms est introuvable.', 'lms_absent');
  return { creds, lms: lmsConnu };
}

/** Un dossier tenu dans `lms_dossiers` par sa clé, créé s'il manque : la racine *Mur*, puis celui d'une publication. */
export async function dossier(base: Base, a: Acces, cle: string, nom: string, parentId: string | null): Promise<string> {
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
  return poserLesFichiers(base, objet, presents, lus, auteur.username);
}

/**
 * **Poser des fichiers déjà lus** dans le dossier d'une publication, au nom
 * du compte des tâches : un fichier de même nom se remplace, et garde son
 * rôle d'illustration. `deposer` y passe après ses contrôles ; la tâche
 * `joindre-au-mur` aussi.
 */
export async function poserLesFichiers(base: Base, objet: Objet, presents: FichierDuMur[], lus: Array<{ nom: string; type: string; octets: ArrayBuffer }>, deposePar: string): Promise<FichierDuMur[]> {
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
      deposePar: deposePar.toLowerCase(),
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

// — Le PDF d'un article ————————————————————————————————————————————————————

/**
 * **Le texte d'une publication du Mur, en pièces pour Typst**, avec les octets
 * de ses fichiers joints (0.66) : `![[nom]]` et `![…](nom)` d'un fichier joint
 * se composent ; `![[illustration]]` est l'illustration, ou rien s'il n'y en a
 * pas. Le texte reçu est déjà prêt pour cmarker (encadrés compris).
 */
export async function piecesPourTypst(base: Base, objet: Objet, texte: string): Promise<{ pieces: PieceTypst[]; fichiers: Record<string, Buffer> }> {
  const joints = await lesFichiers(base, objet);
  const illustration = joints.find((f) => f.illustration)?.nom ?? null;
  const source = illustration ? texte : texte.replace(/!\[\[\s*illustration\s*\]\]/g, '');
  const connus = new Set([...joints.map((f) => f.nom), ...(illustration ? [REPERE_D_ILLUSTRATION] : [])]);
  const fichiers: Record<string, Buffer> = {};
  const prets = new Map<string, { chemin: string; pages: number | null } | null>();
  const pieces: PieceTypst[] = [];
  for (const p of decouper(source, connus)) {
    if ('texte' in p) pieces.push({ texte: p.texte });
    else if ('introuvable' in p) pieces.push({ introuvable: p.introuvable });
    else {
      const nom = p.fichier === REPERE_D_ILLUSTRATION ? (illustration as string) : p.fichier;
      if (!prets.has(nom)) prets.set(nom, await pourTypst(base, objet, nom, fichiers, prets.size));
      const pret = prets.get(nom);
      pieces.push(pret ? { depot: { ...pret, page: p.page, taille: p.taille ?? null } } : { introuvable: `${nom} (illisible)` });
    }
  }
  return { pieces, fichiers };
}

/** Un fichier joint, posé pour Typst : un SVG tel quel, une image ou un PDF par `enoncesDuDepot`. */
async function pourTypst(base: Base, objet: Objet, nom: string, fichiers: Record<string, Buffer>, rang: number) {
  const f = await lireLeFichier(base, objet, nom).catch(() => null);
  if (!f) return null;
  const octets = Buffer.from(f.octets);
  if (f.type === 'image/svg+xml') {
    fichiers[`f-${rang}.svg`] = octets;
    return { chemin: `/f-${rang}.svg`, pages: null };
  }
  const lu = await enoncesDuDepot(octets, f.type);
  if ('refus' in lu) return null;
  const depot = lu.enonces as { chemin: string; pages: number | null };
  const [, contenu] = Object.entries(lu.fichiers ?? {})[0] ?? [];
  if (!contenu) return null;
  const extension = depot.pages === null ? (/\.([a-z0-9]+)$/.exec(depot.chemin)?.[1] ?? 'png') : 'pdf';
  fichiers[`f-${rang}.${extension}`] = contenu;
  return { chemin: `/f-${rang}.${extension}`, pages: depot.pages };
}
