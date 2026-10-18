import { dossierEnfant } from '@/lib/lms/fichiers';
import { CLE_RACINE, MATIERES_DES_SUJETS, NOM_DE_LA_RACINE } from '@/lib/lms/sujets';
import { tenirLaRacine } from '@/lib/taches/racine-partagee';
import type { ContexteDeTache } from '@/lib/taches/contexte';

/**
 * **Les sujets de concours dans Files** (chantier 0.64, lot 1) — la racine
 * `Sujets de concours/`, son partage, et un dossier par matière. Le contenu
 * n'est pas son affaire : sisadmin@ le publie dans Files, qui en est la seule
 * source. Idempotente ; chaque nuit, pour les promotions nouvelles.
 */
export async function sujetsDansFichiers(ctx: ContexteDeTache): Promise<number> {
  const { lmsId, racine, noeuds, changes } = await tenirLaRacine(ctx, CLE_RACINE, NOM_DE_LA_RACINE);
  let n = changes;
  for (const matiere of MATIERES_DES_SUJETS) {
    if (racine && noeuds.some((x) => x.parentId === racine && x.name === matiere && !x.blobId)) continue;
    ctx.journal(`+ ${NOM_DE_LA_RACINE}/${matiere}/`);
    n++;
    if (ctx.pourDeVrai && racine) await dossierEnfant(ctx.creds, lmsId, noeuds, racine, matiere);
  }
  if (!n) ctx.journal('= rien à faire');
  return n;
}
