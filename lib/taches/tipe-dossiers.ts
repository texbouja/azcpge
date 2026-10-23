import { baseSis } from '@/db/client';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { rattraperLesDossiers } from '@/lib/sis/tipe-dossiers';
import type { ContexteDeTache } from '@/lib/taches/contexte';

/**
 * **Les dossiers TIPE des élèves, chaque nuit** (chantier 0.90, plan § 4) :
 * chacun reprend le partage que l'encadrement dit — un encadrant parti, un
 * report qui a échoué le jour. Sans `pour-de-vrai`, la tâche compte et
 * n'écrit rien.
 */
export async function tipeDossiers(ctx: ContexteDeTache): Promise<number> {
  const base = baseSis();
  const { fuseau } = await lireLaConfiguration(base);
  const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));
  if (!ctx.pourDeVrai) {
    ctx.journal(`= dossiers TIPE ${annee} : à reprendre la nuit`);
    return 0;
  }
  const r = await rattraperLesDossiers(base, annee);
  ctx.journal(`= dossiers TIPE ${annee} : ${r.reportes}/${r.dossiers} repartagés`);
  return r.reportes;
}
