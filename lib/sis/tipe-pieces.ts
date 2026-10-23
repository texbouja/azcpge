import { and, asc, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { tipePieces } from '@/db/schema';
import { droitsDesTaches } from '@/lib/mur/droits-des-taches';
import { compteLms, creer, lireNoeuds, nomLibre, supprimer, tousLesNoeuds } from '@/lib/lms/fichiers';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { exigerLaPlaceDesPieces, marquerARefaire } from '@/lib/sis/quota';
import { dossierDeLEleve } from '@/lib/sis/tipe-dossiers';

type Base = ReturnType<typeof baseSis>;

/**
 * **Les pièces de la carte TIPE** (chantier 0.90, lot 7) — l'élève seul en
 * dépose et en retire, **à son nom** : Stalwart refuse ce que son droit
 * d'écrire ne couvre pas. Le fichier vit dans son dossier ; la ligne dit
 * que la carte l'a déposé. La carte ne montre que ces lignes : quiconque
 * atteint le compte `lms` peut écrire à l'aveugle dans le dossier (0.21).
 */
export class PieceRefusee extends Error {
  constructor(readonly code: 'dossier_absent' | 'drive_absent' | 'piece_inconnue') {
    super(code);
    this.name = 'PieceRefusee';
  }
}

export interface PieceTipe {
  id: string;
  nom: string;
  type: string | null;
  taille: number | null;
  deposeeLe: string;
  /** Le fichier dans le compte `lms`, que le lecteur télécharge en son nom. */
  blobId: string | null;
}

const SUJET = 'tache:tipe-pieces';

/** **Déposer** un fichier que l'élève a téléversé dans son compte (son blob). */
export async function deposer(
  base: Base,
  creds: StalwartCredentials,
  annee: string,
  eleveId: string,
  fichier: { blobId: string; nom: string; type: string | null; taille: number | null }
): Promise<string> {
  const domaine = creds.username.split('@')[1] ?? '';
  const lmsId = await compteLms(creds, domaine);
  if (!lmsId) throw new PieceRefusee('drive_absent');
  await exigerLaPlaceDesPieces(creds, base, [fichier.blobId], lmsId);
  // Posé s'il manque — y compris détruit par l'élève : il se repose, vide, avec ses partages.
  const dossier = await dossierDeLEleve(base, eleveId, annee);
  if (!dossier) throw new PieceRefusee('dossier_absent');
  const noeuds = await tousLesNoeuds(creds, lmsId);
  const [noeud] = await creer(creds, lmsId, [
    { name: nomLibre(noeuds, dossier, fichier.nom), parentId: dossier, blobId: fichier.blobId, type: fichier.type ?? undefined }
  ]);
  const id = crypto.randomUUID();
  try {
    await base.insert(tipePieces).values({ id, annee, eleveId, noeud, nom: fichier.nom, type: fichier.type, taille: fichier.taille });
  } catch (error) {
    // Rien en base : le fichier ne reste pas orphelin dans le dossier.
    await supprimer(creds, lmsId, [noeud]).catch(() => undefined);
    throw error;
  }
  return id;
}

/** **Retirer** une pièce : son fichier quitte le dossier, sa ligne la carte. */
export async function retirer(base: Base, creds: StalwartCredentials, annee: string, eleveId: string, pieceId: string): Promise<void> {
  const [p] = await base
    .select({ noeud: tipePieces.noeud })
    .from(tipePieces)
    .where(and(eq(tipePieces.id, pieceId), eq(tipePieces.annee, annee), eq(tipePieces.eleveId, eleveId)))
    .limit(1);
  if (!p) throw new PieceRefusee('piece_inconnue');
  const lmsId = await compteLms(creds, creds.username.split('@')[1] ?? '');
  if (lmsId) await supprimer(creds, lmsId, [p.noeud]);
  await base.delete(tipePieces).where(eq(tipePieces.id, pieceId));
  await marquerARefaire(base, creds.username);
}

/**
 * **Les pièces d'un élève**, lues au nom du centre. Une pièce que l'élève a
 * retirée depuis Files, ou avec son dossier, quitte la carte ici.
 */
export async function piecesDe(base: Base, annee: string, eleveId: string, domaine: string): Promise<{ lmsId: string | null; pieces: PieceTipe[] }> {
  const lignes = await base
    .select()
    .from(tipePieces)
    .where(and(eq(tipePieces.annee, annee), eq(tipePieces.eleveId, eleveId)))
    .orderBy(asc(tipePieces.deposeeLe));
  if (!lignes.length) return { lmsId: null, pieces: [] };
  const creds = await droitsDesTaches(SUJET);
  const lmsId = creds ? await compteLms(creds, domaine) : null;
  if (!creds || !lmsId) {
    return { lmsId, pieces: lignes.map((l) => ({ id: l.id, nom: l.nom, type: l.type, taille: l.taille, deposeeLe: l.deposeeLe.toISOString(), blobId: null })) };
  }
  const noeuds = new Map((await lireNoeuds(creds, lmsId, lignes.map((l) => l.noeud))).map((n) => [n.id, n]));
  const perdues = lignes.filter((l) => !noeuds.has(l.noeud)).map((l) => l.id);
  if (perdues.length) await base.delete(tipePieces).where(inArray(tipePieces.id, perdues));
  return {
    lmsId,
    pieces: lignes
      .filter((l) => noeuds.has(l.noeud))
      .map((l) => ({ id: l.id, nom: l.nom, type: l.type, taille: l.taille, deposeeLe: l.deposeeLe.toISOString(), blobId: noeuds.get(l.noeud)?.blobId ?? null }))
  };
}

/** Les pièces de ces élèves, pour les données personnelles (0.17). */
export async function piecesDesEleves(base: Base, eleveIds: string[]) {
  if (!eleveIds.length) return [];
  return base.select().from(tipePieces).where(inArray(tipePieces.eleveId, eleveIds));
}
