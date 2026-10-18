import { CLE_RACINE } from '@/lib/lms/temoignages';
import { tenirLaRacine } from '@/lib/taches/racine-partagee';
import type { ContexteDeTache } from '@/lib/taches/contexte';

/**
 * **Le partage des témoignages dans Files** (chantiers 0.39, 0.62) — la
 * racine `Témoignages/`, partagée en lecture aux promotions de l'année, aux
 * professeurs et à la direction. Files est la seule source du recueil depuis
 * 0.62 : la tâche ne touche plus au contenu, elle fait entrer chaque nuit les
 * promotions nouvelles dans le partage.
 */
export async function temoignagesDansFichiers(ctx: ContexteDeTache): Promise<number> {
  const { changes } = await tenirLaRacine(ctx, CLE_RACINE, 'Témoignages');
  if (!changes) ctx.journal('= rien à faire');
  return changes;
}
