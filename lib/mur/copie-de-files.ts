import { eq, like } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { lmsDossiers } from '@/db/schema';
import { droitsDesTaches, oublierLesDroits } from '@/lib/mur/droits-des-taches';
import { lireNoeuds, lirePartages, tousLesNoeuds, type Noeud } from '@/lib/lms/fichiers';
import { principaux } from '@/lib/lms/publications';
import { CLE_RACINE as RACINE_DES_PROGRAMMES } from '@/lib/taches/programmes-dans-fichiers';
import { CLE_RACINE as RACINE_DES_TEMOIGNAGES, lesRecueils, type Recueil } from '@/lib/lms/temoignages';
import { CLE_RACINE as RACINE_DES_SUJETS, lesSujets, type Matiere } from '@/lib/lms/sujets';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import { lesProgrammesMarocains, type ProgrammeMarocain } from '@/lib/lms/programmes-marocains';
import { downloadFileBlob } from '@/lib/wopi/files';
import { logger } from '@/lib/logger';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';

/**
 * **La copie de Files, lue pour les écrans du Mur** (chantier 0.61) — les
 * programmes et les témoignages s'y corrigent (sisadmin@) ; les écrans la
 * lisent, au nom du compte des tâches, qui l'a posée : tous ceux qui entrent
 * au mur lisent la même chose, qu'ils soient ou non des groupes partagés.
 *
 * **Une correction se voit dans la minute** : la liste des fichiers se relit
 * au plus toutes les 60 s ; un texte ne se télécharge qu'une fois par version.
 * **Sans Files**, la copie est vide, et l'écran lit le dépôt.
 */
export const GENRES = { programme: 'programme:', temoignage: 'temoignage:' } as const;
export type GenreDeCopie = keyof typeof GENRES;

export interface Copie {
  /** Le texte de chaque fichier, par sa clé sans le genre (`2025/maths-x-04`, `math-mp-mpi`). */
  textes: Map<string, string>;
  /** Le document que l'éditeur ouvre (`compte:nœud`), par la même clé. */
  documents: Map<string, string>;
}

const VIDE: Copie = { textes: new Map(), documents: new Map() };
const FRAICHEUR = 60_000;
const PAR_LECTURE = 200;

let compteLms: string | null = null;
const lues = new Map<GenreDeCopie, { a: number; copie: Promise<Copie> }>();
/** Les textes, par version : un blob ne change jamais. */
const textes = new Map<string, string>();

const lesDroits = () => droitsDesTaches('mur:copie');

async function lire(genre: GenreDeCopie): Promise<Copie> {
  const creds = await lesDroits();
  if (!creds) return VIDE;
  compteLms ??= await trouverLeCompteLms(creds, creds.username.split('@')[1] ?? '');
  if (!compteLms) return VIDE;
  const lms = compteLms;
  const prefixe = GENRES[genre];
  const lignes = await baseSis()
    .select({ cle: lmsDossiers.cle, noeud: lmsDossiers.noeud })
    .from(lmsDossiers)
    .where(like(lmsDossiers.cle, `${prefixe}%`));
  const ids = lignes.map((l) => l.noeud);
  const noeuds = [];
  for (let i = 0; i < ids.length; i += PAR_LECTURE) noeuds.push(...(await lireNoeuds(creds, lms, ids.slice(i, i + PAR_LECTURE))));
  const parId = new Map(noeuds.map((n) => [n.id, n]));
  const copie: Copie = { textes: new Map(), documents: new Map() };
  await Promise.all(
    lignes.map(async ({ cle, noeud }) => {
      const n = parId.get(noeud);
      if (!n?.blobId) return;
      let texte = textes.get(n.blobId);
      if (texte === undefined) {
        const r = await downloadFileBlob(creds, lms, n.blobId, n.name, 'text/markdown');
        if (!r.ok) return;
        texte = await r.text();
        textes.set(n.blobId, texte);
      }
      const k = cle.slice(prefixe.length);
      copie.textes.set(k, texte);
      copie.documents.set(k, `${lms}:${noeud}`);
    })
  );
  return copie;
}

/** **La copie d'un genre** ; vide si Files ne répond pas. */
export async function laCopie(genre: GenreDeCopie): Promise<Copie> {
  const deja = lues.get(genre);
  if (deja && Date.now() - deja.a < FRAICHEUR) return deja.copie;
  const copie = lire(genre).catch((erreur) => {
    logger.warn('Mur : la copie de Files est illisible, le dépôt la remplace', { genre, erreur: erreur instanceof Error ? erreur.message : String(erreur) });
    oublierLesDroits('mur:copie');
    lues.delete(genre);
    return VIDE;
  });
  lues.set(genre, { a: Date.now(), copie });
  return copie;
}

/** Une image d'un dossier d'année (0.64) : une figure qu'une planche inclut (`![[nom]]`). */
export interface ImageDeFiles {
  nom: string;
  blobId: string;
  type: string;
}

const IMAGE = /\.(svg|png|jpe?g|webp|gif)$/i;
const TYPE_D_IMAGE: Record<string, string> = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };

export interface Temoignages {
  recueils: Recueil[];
  /** Les images de chaque année, par année. */
  images: Map<string, ImageDeFiles[]>;
  /** Le compte `lms` : l'écran y lit les images. */
  compte: string | null;
  /** Le document que l'éditeur ouvre (`compte:nœud`), par `<année>/<planche>`. */
  documents: Map<string, string>;
}

const AUCUN_TEMOIGNAGE: Temoignages = { recueils: [], documents: new Map(), images: new Map(), compte: null };
let temoignages: { a: number; lus: Promise<Temoignages> } | null = null;

async function lireLesTemoignages(): Promise<Temoignages> {
  const creds = await lesDroits();
  if (!creds) return AUCUN_TEMOIGNAGE;
  compteLms ??= await trouverLeCompteLms(creds, creds.username.split('@')[1] ?? '');
  if (!compteLms) return AUCUN_TEMOIGNAGE;
  const lms = compteLms;
  const [ligne] = await baseSis().select({ noeud: lmsDossiers.noeud }).from(lmsDossiers).where(eq(lmsDossiers.cle, RACINE_DES_TEMOIGNAGES)).limit(1);
  if (!ligne) return AUCUN_TEMOIGNAGE;
  const noeuds = await tousLesNoeuds(creds, lms);
  const enfants = (parent: string) => noeuds.filter((n) => n.parentId === parent);
  const texteDe = async (n: Noeud): Promise<string | null> => {
    if (!n.blobId) return '';
    const deja = textes.get(n.blobId);
    if (deja !== undefined) return deja;
    const r = await downloadFileBlob(creds, lms, n.blobId, n.name, 'text/markdown');
    if (!r.ok) return null;
    const t = await r.text();
    textes.set(n.blobId, t);
    return t;
  };
  const annees = await Promise.all(
    enfants(ligne.noeud)
      .filter((d) => !d.blobId && /^\d{4}$/.test(d.name))
      .map(async (d) => ({
        annee: d.name,
        fichiers: (
          await Promise.all(
            enfants(d.id)
              .filter((f) => f.blobId && /\.md$/i.test(f.name))
              .map(async (f) => {
                const texte = await texteDe(f);
                return texte === null ? null : { id: f.id, nom: f.name, texte };
              })
          )
        ).filter((f): f is NonNullable<typeof f> => !!f),
      }))
  );
  const recueils = lesRecueils(annees);
  const documents = new Map(recueils.flatMap((r) => r.planches.map((p) => [`${r.annee}/${p.fiche.id}`, `${lms}:${p.fiche.id}`] as const)));
  const images = new Map(
    enfants(ligne.noeud)
      .filter((d) => !d.blobId && /^\d{4}$/.test(d.name))
      .map((d) => [
        d.name,
        enfants(d.id)
          .filter((f) => f.blobId && IMAGE.test(f.name))
          .map((f) => ({ nom: f.name, blobId: f.blobId as string, type: f.type ?? TYPE_D_IMAGE[IMAGE.exec(f.name)![1].toLowerCase()] })),
      ])
  );
  return { recueils, documents, images, compte: lms };
}

/**
 * **Les témoignages, tels que Files les porte** (0.62) — la seule source :
 * le dossier *Témoignages*, relu au plus toutes les 60 s. Files muet, une
 * erreur : il n'y a plus de dépôt derrière.
 */
export async function lesTemoignages(): Promise<Temoignages> {
  if (temoignages && Date.now() - temoignages.a < FRAICHEUR) return temoignages.lus;
  const lus = lireLesTemoignages().catch((erreur) => {
    oublierLesDroits('mur:copie');
    temoignages = null;
    throw erreur;
  });
  temoignages = { a: Date.now(), lus };
  return lus;
}

export interface SujetsDeConcours {
  matieres: Matiere[];
  /** Le compte `lms` : la liseuse y lit les PDF, l'éditeur y ouvre les `Sujet.md`. */
  compte: string | null;
  /** Le texte de chaque `Sujet.md` qui en a un, par son nœud. */
  textes: Map<string, string>;
}

const AUCUN_SUJET: SujetsDeConcours = { matieres: [], compte: null, textes: new Map() };
let sujets: { a: number; lus: Promise<SujetsDeConcours> } | null = null;

async function lireLesSujets(): Promise<SujetsDeConcours> {
  const creds = await lesDroits();
  if (!creds) return AUCUN_SUJET;
  compteLms ??= await trouverLeCompteLms(creds, creds.username.split('@')[1] ?? '');
  if (!compteLms) return AUCUN_SUJET;
  const lms = compteLms;
  const [ligne] = await baseSis().select({ noeud: lmsDossiers.noeud }).from(lmsDossiers).where(eq(lmsDossiers.cle, RACINE_DES_SUJETS)).limit(1);
  if (!ligne) return { ...AUCUN_SUJET, compte: lms };
  const noeuds = await tousLesNoeuds(creds, lms);
  const parNoeud = new Map<string, string>();
  const matieres = await lesSujets(ligne.noeud, noeuds, async (n) => {
    if (!n.blobId) return '';
    let t = textes.get(n.blobId);
    if (t === undefined) {
      const r = await downloadFileBlob(creds, lms, n.blobId, n.name, 'text/markdown');
      if (!r.ok) return null;
      t = await r.text();
      textes.set(n.blobId, t);
    }
    parNoeud.set(n.id, t);
    return t;
  });
  return { matieres, compte: lms, textes: parNoeud };
}

/**
 * **Les sujets de concours, tels que Files les porte** (0.64) — la seule
 * source : le dossier *Sujets de concours*, relu au plus toutes les 60 s.
 */
/** Un sujet vient d'être publié (0.64.1) : la prochaine lecture relit Files, sans attendre la minute. */
export function oublierLesSujets(): void {
  sujets = null;
}

export async function lesSujetsDeConcours(): Promise<SujetsDeConcours> {
  if (sujets && Date.now() - sujets.a < FRAICHEUR) return sujets.lus;
  const lus = lireLesSujets().catch((erreur) => {
    oublierLesDroits('mur:copie');
    sujets = null;
    throw erreur;
  });
  sujets = { a: Date.now(), lus };
  return lus;
}

export interface ProgrammesDuMaroc {
  programmes: ProgrammeMarocain[];
  /** Le compte `lms` : la liseuse y lit les PDF. */
  compte: string | null;
}

let duMaroc: { a: number; lus: Promise<ProgrammesDuMaroc> } | null = null;

async function lireLesProgrammesDuMaroc(): Promise<ProgrammesDuMaroc> {
  const creds = await lesDroits();
  if (!creds) return { programmes: [], compte: null };
  compteLms ??= await trouverLeCompteLms(creds, creds.username.split('@')[1] ?? '');
  if (!compteLms) return { programmes: [], compte: null };
  const [ligne] = await baseSis().select({ noeud: lmsDossiers.noeud }).from(lmsDossiers).where(eq(lmsDossiers.cle, RACINE_DES_PROGRAMMES)).limit(1);
  if (!ligne) return { programmes: [], compte: compteLms };
  const lms = compteLms;
  const programmes = await lesProgrammesMarocains(ligne.noeud, await tousLesNoeuds(creds, lms), async (n) => {
    if (!n.blobId) return '';
    let t = textes.get(n.blobId);
    if (t === undefined) {
      const r = await downloadFileBlob(creds, lms, n.blobId, n.name, 'text/markdown');
      if (!r.ok) return null;
      t = await r.text();
      textes.set(n.blobId, t);
    }
    return t;
  });
  return { programmes, compte: lms };
}

/**
 * **Les programmes marocains, tels que Files les porte** (0.38.1) — la seule
 * source : `Programmes/Maroc/`, relu au plus toutes les 60 s.
 */
export async function lesProgrammesDuMaroc(): Promise<ProgrammesDuMaroc> {
  if (duMaroc && Date.now() - duMaroc.a < FRAICHEUR) return duMaroc.lus;
  const lus = lireLesProgrammesDuMaroc().catch((erreur) => {
    oublierLesDroits('mur:copie');
    duMaroc = null;
    throw erreur;
  });
  duMaroc = { a: Date.now(), lus };
  return lus;
}

/**
 * **Un PDF d'un programme marocain**, lu au nom du compte des tâches (0.38.1) :
 * tous ceux qui entrent au Mur le lisent, sans partage par groupe (0.66).
 * Son nom de téléchargement dit le programme : `Mathématiques — MPSI (A4).pdf`.
 */
export async function lePdfDuMaroc(noeud: string): Promise<{ nom: string; octets: ArrayBuffer } | null> {
  const { programmes, compte } = await lesProgrammesDuMaroc();
  const p = programmes.find((x) => x.fichiers.some((f) => f.noeud === noeud));
  const f = p?.fichiers.find((x) => x.noeud === noeud);
  const creds = await lesDroits();
  if (!p || !f || !compte || !creds) return null;
  const r = await downloadFileBlob(creds, compte, f.blobId, f.nom, 'application/pdf');
  if (!r.ok) return null;
  return { nom: `${p.matiere} — ${p.classe} (${f.nom.replace(/\.pdf$/i, '')}).pdf`, octets: await r.arrayBuffer() };
}

const RACINES: Record<GenreDeCopie, string> = { programme: RACINE_DES_PROGRAMMES, temoignage: RACINE_DES_TEMOIGNAGES };

/**
 * **Qui corrige la copie** (0.61) — l'éditeur n'écrit d'ordinaire que les
 * documents de qui l'ouvre (12 oct.) ; un fichier de la copie s'écrit aussi
 * par qui son dossier partage en écriture : sisadmin@ seul, pour l'instant.
 * `document` : `compte:nœud`, tel que l'éditeur le reçoit.
 */
export async function peutCorriger(adresse: string, document: string): Promise<boolean> {
  const i = document.indexOf(':');
  if (i < 0) return false;
  const [compte, noeud] = [document.slice(0, i), document.slice(i + 1)];
  const creds = await lesDroits().catch(() => null);
  if (!creds) return false;
  compteLms ??= await trouverLeCompteLms(creds, creds.username.split('@')[1] ?? '');
  if (!compteLms || compte !== compteLms) return false;
  const base = baseSis();
  const [ligne] = await base.select({ cle: lmsDossiers.cle }).from(lmsDossiers).where(eq(lmsDossiers.noeud, noeud)).limit(1);
  const genre = (Object.keys(GENRES) as GenreDeCopie[]).find((g) => ligne?.cle.startsWith(GENRES[g]));
  // Un fichier ajouté dans Files n'a pas de ligne : il est des témoignages (0.62) ou des sujets (0.64) s'il est sous leur racine.
  let racine: { noeud: string } | undefined;
  if (genre) [racine] = await base.select({ noeud: lmsDossiers.noeud }).from(lmsDossiers).where(eq(lmsDossiers.cle, RACINES[genre])).limit(1);
  else
    for (const cle of [RACINE_DES_TEMOIGNAGES, RACINE_DES_SUJETS]) {
      const [r] = await base.select({ noeud: lmsDossiers.noeud }).from(lmsDossiers).where(eq(lmsDossiers.cle, cle)).limit(1);
      if (r && (await sousLaRacine(creds, compteLms, noeud, r.noeud))) {
        racine = r;
        break;
      }
    }
  if (!racine) return false;
  const [partages, ids] = await Promise.all([lirePartages(creds, compteLms, [racine.noeud]), principaux(creds, [adresse])]);
  const moi = ids.get(adresse.toLowerCase());
  return !!moi && !!partages.get(racine.noeud)?.[moi]?.mayModifyContent;
}

/** Le nœud est-il sous `racine` ? Quelques niveaux suffisent : `Témoignages/<année>/<fichier>`. */
async function sousLaRacine(creds: StalwartCredentials, compte: string, noeud: string, racine: string): Promise<boolean> {
  let id: string | null = noeud;
  for (let niveau = 0; id && niveau < 4; niveau++) {
    const [n]: Noeud[] = await lireNoeuds(creds, compte, [id]);
    id = n?.parentId ?? null;
    if (id === racine) return true;
  }
  return false;
}
