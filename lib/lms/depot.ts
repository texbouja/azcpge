import { and, asc, eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { collesClotures, collesDepots } from '@/db/schema';
import { contexteDe, type Acteur } from '@/lib/lms/acces';
import { creer, dossierEnfant, nomLibre, supprimer, tousLesNoeuds } from '@/lib/lms/fichiers';
import { cleDuProfesseur, dossierRacine } from '@/lib/lms/publications';
import { nomDeDepot } from '@/lib/sis/inclusions';
import { exigerLaPlaceDesPieces, marquerARefaire } from '@/lib/sis/quota';

type Base = PostgresJsDatabase<typeof schema>;
export type Depose = typeof collesDepots.$inferSelect;

/**
 * **Le dépôt de la séance** (chantier 0.22.9) — les fichiers d'une colle,
 * communs à ses planches, qui les incluent par `![[nom]]`. Rangés dans le
 * Drive du colleur, `Colles/<classe>/<semaine>/`, que la direction lit déjà.
 * Le nom ne se renomme pas ; colle close, le dépôt est gelé : un rapport
 * envoyé ne doit pas changer.
 */
export const TYPES_PRIS = /^(application\/pdf|image\/(png|jpeg|webp|gif|svg\+xml))$/;

export async function depotsDeLaSeance(base: Base, creneauId: string, semaine: string): Promise<Depose[]> {
  return base
    .select()
    .from(collesDepots)
    .where(and(eq(collesDepots.creneauId, creneauId), eq(collesDepots.semaine, semaine)))
    .orderBy(asc(collesDepots.deposeLe), asc(collesDepots.nom));
}

export async function seanceClose(base: Base, creneauId: string, semaine: string): Promise<boolean> {
  const [c] = await base
    .select({ c: collesClotures.creneauId })
    .from(collesClotures)
    .where(and(eq(collesClotures.creneauId, creneauId), eq(collesClotures.semaine, semaine)))
    .limit(1);
  return !!c;
}

/** **Déposer** un fichier déjà téléversé par le colleur (son blob) : rangé, nommé, compté au quota. */
export async function deposer(
  acteur: Acteur,
  seance: { creneauId: string; semaine: string; classe: string },
  fichier: { blobId: string; nom: string; type: string; taille: number | null }
): Promise<Depose> {
  const ctx = contexteDe(acteur);
  await exigerLaPlaceDesPieces(ctx.creds, acteur.base, [fichier.blobId], ctx.lmsId);
  const racine = await dossierRacine(acteur.base, cleDuProfesseur(acteur.adresse));
  if (!racine) throw new DepotRefuse('dossier_absent');
  const existants = await depotsDeLaSeance(acteur.base, seance.creneauId, seance.semaine);
  const nom = nomDeDepot(fichier.nom, existants.map((d) => d.nom));

  const noeuds = await tousLesNoeuds(ctx.creds, ctx.lmsId);
  const colles = await dossierEnfant(ctx.creds, ctx.lmsId, noeuds, racine, 'Colles');
  const classe = await dossierEnfant(ctx.creds, ctx.lmsId, noeuds, colles, seance.classe.replace(/[/\\]/g, '-'));
  const dossier = await dossierEnfant(ctx.creds, ctx.lmsId, noeuds, classe, seance.semaine);
  const [noeud] = await creer(ctx.creds, ctx.lmsId, [{ name: nomLibre(noeuds, dossier, nom), parentId: dossier, blobId: fichier.blobId, type: fichier.type }]);

  const [pose] = await acteur.base
    .insert(collesDepots)
    .values({
      id: crypto.randomUUID(),
      creneauId: seance.creneauId,
      semaine: seance.semaine,
      nom,
      noeud,
      type: fichier.type,
      taille: fichier.taille,
      auteur: acteur.adresse
    })
    .returning();
  return pose;
}

/** **Retirer** un fichier du dépôt : son fichier quitte le Drive. La colle close, le dépôt est gelé. */
export async function retirerDuDepot(acteur: Acteur, depot: Depose): Promise<void> {
  if (await seanceClose(acteur.base, depot.creneauId, depot.semaine)) throw new DepotRefuse('depot_gele');
  const ctx = contexteDe(acteur);
  await supprimer(ctx.creds, ctx.lmsId, [depot.noeud]).catch(() => undefined);
  await marquerARefaire(acteur.base, acteur.adresse);
  await acteur.base.delete(collesDepots).where(eq(collesDepots.id, depot.id));
}

export class DepotRefuse extends Error {
  constructor(readonly code: 'dossier_absent' | 'depot_gele') {
    super(code);
    this.name = 'DepotRefuse';
  }
}
