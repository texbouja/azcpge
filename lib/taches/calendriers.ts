/**
 * **Les calendriers de classe, tenus** (chantier 0.03.7) — une tâche du
 * socle, au nom du compte des tâches :
 *
 * - `calendriers` : republie le calendrier de chaque classe de l'année —
 *   le geste *Publier* de l'emploi du temps, pour toutes. Chaque nuit, en
 *   filet sous la republication qui suit les gestes (lot 3) ;
 */
import { and, asc, eq, isNotNull } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes } from '@/db/schema';
import type { ContexteDeTache } from '@/lib/taches/contexte';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { pousserLaClasse } from '@/lib/sis/calendrier-de-la-classe';
import { publierLesCorrectifs } from '@/lib/sis/correctifs';
import { publierLesEmploisDuTemps } from '@/lib/sis/emplois-du-temps';

async function anneeEnCours(): Promise<string> {
  const { fuseau } = await lireLaConfiguration(baseSis());
  return anneeScolaire(jourDuCentre(new Date(), fuseau));
}

export async function republierLesCalendriers(ctx: ContexteDeTache): Promise<number> {
  const base = baseSis();
  const annee = await anneeEnCours();
  const lesClasses = await base
    .select({ id: classes.id, nom: classes.nom })
    .from(classes)
    .where(and(eq(classes.annee, annee), isNotNull(classes.adresseGroupe)))
    .orderBy(asc(classes.nom));
  let faites = 0;
  for (const c of lesClasses) {
    if (!ctx.pourDeVrai) {
      ctx.journal(`${c.nom} — à republier`);
      continue;
    }
    const r = await pousserLaClasse(ctx.creds, base, c.id).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : 'inconnu' }));
    if (r.ok) {
      faites++;
      const { posees, corrigees, retirees, inchangees } = r.resultat;
      ctx.journal(`${c.nom} → ${r.resultat.groupe} : ${posees} posée(s), ${corrigees} corrigée(s), ${retirees} retirée(s), ${inchangees} inchangée(s)`);
    } else ctx.journal(`${c.nom} — refusé : ${r.error}`);
  }
  return faites;
}

/** Les correctifs (0.03.8, lot 3) : un calendrier par groupe chez diffuseur@. `classe=MP1` pour une seule. */
export async function correctifsDesGroupes(ctx: ContexteDeTache): Promise<number> {
  return publierLesCorrectifs(ctx, await anneeEnCours());
}

/** L'emploi du temps de chaque professeur (0.03.8, lot 4) : ses cours, ses colles. `adresse=…` pour un seul. */
export async function emploisDuTemps(ctx: ContexteDeTache): Promise<number> {
  return publierLesEmploisDuTemps(ctx, await anneeEnCours());
}
