import { eq, like } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { lmsDossiers } from '@/db/schema';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { identiteDuSocle, stalwartInterne } from '@/lib/identite/mode';
import { lireNoeuds, lirePartages } from '@/lib/lms/fichiers';
import { principaux } from '@/lib/lms/publications';
import { CLE_RACINE as RACINE_DES_PROGRAMMES } from '@/lib/taches/programmes-dans-fichiers';
import { CLE_RACINE as RACINE_DES_TEMOIGNAGES } from '@/lib/taches/temoignages-dans-fichiers';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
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
const MARGE_DU_JETON = 5 * 60_000;
const PAR_LECTURE = 200;

let jeton: { creds: StalwartCredentials; jusqua: number } | null = null;
let compteLms: string | null = null;
const lues = new Map<GenreDeCopie, { a: number; copie: Promise<Copie> }>();
/** Les textes, par version : un blob ne change jamais. */
const textes = new Map<string, string>();

async function lesDroits(): Promise<StalwartCredentials | null> {
  const compte = process.env.TACHES_COMPTE?.trim();
  if (!identiteDuSocle() || !compte) return null;
  if (jeton && jeton.jusqua > Date.now()) return jeton.creds;
  const { jeton: j } = await jetonAuNomDe(compte, 'mur:copie');
  const creds = { serverUrl: stalwartInterne(), authHeader: `Bearer ${j}`, username: compte, hasSessionCookie: false, slot: 0, trusted: true };
  jeton = { creds, jusqua: Date.now() + 15 * 60_000 - MARGE_DU_JETON };
  return creds;
}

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
    jeton = null;
    lues.delete(genre);
    return VIDE;
  });
  lues.set(genre, { a: Date.now(), copie });
  return copie;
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
  if (!genre) return false;
  const [racine] = await base.select({ noeud: lmsDossiers.noeud }).from(lmsDossiers).where(eq(lmsDossiers.cle, RACINES[genre])).limit(1);
  if (!racine) return false;
  const [partages, ids] = await Promise.all([lirePartages(creds, compteLms, [racine.noeud]), principaux(creds, [adresse])]);
  const moi = ids.get(adresse.toLowerCase());
  return !!moi && !!partages.get(racine.noeud)?.[moi]?.mayModifyContent;
}
