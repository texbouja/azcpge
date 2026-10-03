import { and, asc, eq, inArray, max } from 'drizzle-orm';
import { cahierEntrees, cahierPieces, classes, matieres, seances } from '@/db/schema';
import type { Contexte } from '@/lib/lms/publications';
import { cleDuProfesseur, dossierRacine, principaux } from '@/lib/lms/publications';
import { GROUPE_DIRECTION } from '@/lib/lms/groupes';
import { creer, dossierEnfant, LECTURE, lireNoeuds, modifier, nomLibre, supprimer, tousLesNoeuds, TOUT, type Droits } from '@/lib/lms/fichiers';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { exigerLaPlaceDesPieces, marquerARefaire } from '@/lib/sis/quota';

/**
 * **Les pièces du cahier de textes** (chantier 0.25) — un manuscrit
 * photographié, un PDF (Sadik, 1ᵉʳ oct.). Chacune est un fichier du Drive du
 * centre, dans le dossier du professeur (0.21) :
 * `<Matière>/Cahier de textes/<Classe>/`. Le dossier de la classe se partage
 * à son professeur et à la direction, et à eux seuls : les élèves ne lisent
 * pas le cahier.
 */
export const DOSSIER_DU_CAHIER = 'Cahier de textes';

/** Le dossier du cahier d'un cours, créé au besoin, partagé au professeur et à la direction. */
async function dossierDuCours(ctx: Contexte, professeur: string, seanceId: string): Promise<string> {
  const [s] = await ctx.base
    .select({ matiere: matieres.nomCourt, classe: classes.nom })
    .from(seances)
    .innerJoin(classes, eq(classes.id, seances.classeId))
    .innerJoin(matieres, eq(matieres.id, seances.matiereId))
    .where(eq(seances.id, seanceId))
    .limit(1);
  const racine = await dossierRacine(ctx.base, cleDuProfesseur(professeur));
  if (!s || !racine) throw new Error('Le dossier du professeur n’est pas encore préparé.');
  const noeuds = await tousLesNoeuds(ctx.creds, ctx.lmsId);
  const matiere = await dossierEnfant(ctx.creds, ctx.lmsId, noeuds, racine, s.matiere);
  const cahier = await dossierEnfant(ctx.creds, ctx.lmsId, noeuds, matiere, DOSSIER_DU_CAHIER);
  const dossier = await dossierEnfant(ctx.creds, ctx.lmsId, noeuds, cahier, s.classe.replace(/[/\\]/g, '-'));
  // Le partage se pose à chaque ajout : il ne coûte rien, et un dossier créé
  // avant que la direction n'existe dans l'annuaire se rattrape seul.
  const ids = await principaux(ctx.creds, [professeur.toLowerCase(), `${GROUPE_DIRECTION}@${ctx.domaine}`]);
  const shareWith: Record<string, Droits> = {};
  const moi = ids.get(professeur.toLowerCase());
  const direction = ids.get(`${GROUPE_DIRECTION}@${ctx.domaine}`);
  if (moi) shareWith[moi] = TOUT;
  if (direction) shareWith[direction] = LECTURE;
  await modifier(ctx.creds, ctx.lmsId, { [dossier]: { shareWith } });
  return dossier;
}

/**
 * **Ajoute une pièce à l'entrée d'une séance** — l'entrée naît au besoin,
 * comme si l'on avait écrit : une photo suffit à remplir une séance.
 */
export async function ajouterLaPiece(
  ctx: Contexte,
  seanceId: string,
  professeur: string,
  fichier: { blobId: string; nom: string; type: string },
  jour: string
): Promise<string> {
  await exigerLaPlaceDesPieces(ctx.creds, ctx.base, [fichier.blobId], ctx.lmsId);
  const dossier = await dossierDuCours(ctx, professeur, seanceId);
  const noeuds = await tousLesNoeuds(ctx.creds, ctx.lmsId);
  const nom = nomLibre(noeuds, dossier, `${jour} — ${fichier.nom}`);
  const [noeud] = await creer(ctx.creds, ctx.lmsId, [{ name: nom, parentId: dossier, blobId: fichier.blobId, type: fichier.type }]);
  const id = crypto.randomUUID();
  try {
    await ctx.base.transaction(async (tx) => {
      await tx.insert(cahierEntrees).values({ seanceId, mode: 'riche', auteur: professeur }).onConflictDoNothing();
      await tx.update(seances).set({ detachee: true }).where(eq(seances.id, seanceId));
      const [{ rang }] = await tx.select({ rang: max(cahierPieces.rang) }).from(cahierPieces).where(eq(cahierPieces.seanceId, seanceId));
      await tx.insert(cahierPieces).values({ id, seanceId, noeud, rang: (rang ?? -1) + 1 });
    });
  } catch (error) {
    // Rien en base : le fichier ne reste pas orphelin dans le dossier.
    await supprimer(ctx.creds, ctx.lmsId, [noeud]).catch(() => undefined);
    throw error;
  }
  return id;
}

/** Retire une pièce : la ligne, et le fichier du dossier. */
export async function retirerLaPiece(ctx: Contexte, seanceId: string, pieceId: string): Promise<boolean> {
  const [p] = await ctx.base
    .select({ noeud: cahierPieces.noeud })
    .from(cahierPieces)
    .where(and(eq(cahierPieces.id, pieceId), eq(cahierPieces.seanceId, seanceId)))
    .limit(1);
  if (!p) return false;
  await ctx.base.delete(cahierPieces).where(eq(cahierPieces.id, pieceId));
  await supprimer(ctx.creds, ctx.lmsId, [p.noeud]).catch(() => undefined);
  await marquerARefaire(ctx.base, ctx.creds.username);
  return true;
}

export interface PieceDuCahier {
  id: string;
  nom: string;
  type: string | null;
  taille: number | null;
  blobId: string | null;
}

/**
 * **Les pièces de quelques séances, lues au nom du lecteur** : Stalwart
 * tranche — une pièce qu'il ne peut pas lire ne revient pas.
 */
export async function piecesDesSeances(
  ctx: { base: Contexte['base']; creds: StalwartCredentials; lmsId: string | null },
  seanceIds: string[]
): Promise<Map<string, PieceDuCahier[]>> {
  const sortie = new Map<string, PieceDuCahier[]>();
  if (!seanceIds.length || !ctx.lmsId) return sortie;
  const lignes = await ctx.base
    .select({ id: cahierPieces.id, seanceId: cahierPieces.seanceId, noeud: cahierPieces.noeud })
    .from(cahierPieces)
    .where(inArray(cahierPieces.seanceId, seanceIds))
    .orderBy(asc(cahierPieces.seanceId), asc(cahierPieces.rang));
  if (!lignes.length) return sortie;
  const noeuds = await lireNoeuds(ctx.creds, ctx.lmsId, lignes.map((l) => l.noeud)).catch(() => []);
  const parNoeud = new Map(noeuds.map((n) => [n.id, n]));
  for (const l of lignes) {
    const n = parNoeud.get(l.noeud);
    if (!n) continue;
    sortie.set(l.seanceId, [...(sortie.get(l.seanceId) ?? []), { id: l.id, nom: n.name, type: n.type ?? null, taille: n.size ?? null, blobId: n.blobId ?? null }]);
  }
  return sortie;
}
