import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { lmsCorbeille } from '@/db/schema';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import { echues } from '@/lib/lms/corbeille';
import { tousLesNoeuds } from '@/lib/lms/fichiers';
import { rangerLeNoeud } from '@/lib/taches/ranger-a-part';
import type { ContexteDeTache } from '@/lib/taches/contexte';

/**
 * **La corbeille, au terme** (0.42, lot 8) — une publication supprimée depuis
 * trente jours quitte la corbeille ; son dossier se range à part, sans
 * partage : aucun fichier ne s'efface. Sans `pour-de-vrai`, la tâche dit ce
 * qu'elle ferait.
 */
export async function corbeille(ctx: ContexteDeTache): Promise<number> {
  const base = baseSis();
  const lignes = await echues(base, new Date());
  if (!lignes.length) return 0;
  const domaine = ctx.creds.username.split('@')[1] ?? '';
  const lmsId = await trouverLeCompteLms(ctx.creds, domaine);
  if (!lmsId) throw new Error('Le compte lms est introuvable.');
  const noeuds = await tousLesNoeuds(ctx.creds, lmsId);
  for (const l of lignes) {
    ctx.journal(`- ${l.titre} (${l.auteur})`);
    if (!ctx.pourDeVrai) continue;
    // Chez son auteur (0.42, lot 10.4), le dossier est dans son compte : il y reste, à lui.
    if (l.dossier && !l.chezLui && noeuds.some((n) => n.id === l.dossier)) await rangerLeNoeud({ base, creds: ctx.creds, lmsId }, noeuds, l.dossier, `${l.titre} — ${l.auteur.split('@')[0]}`);
    await base.delete(lmsCorbeille).where(eq(lmsCorbeille.publicationId, l.id));
  }
  return lignes.length;
}
