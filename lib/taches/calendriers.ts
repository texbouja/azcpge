/**
 * **Les calendriers de classe, tenus** (chantier 0.03.7) — deux tâches du
 * socle, au nom du compte des tâches :
 *
 * - `calendriers` : republie le calendrier de chaque classe de l'année —
 *   le geste *Publier* de l'emploi du temps, pour toutes. Chaque nuit, en
 *   filet sous la republication qui suit les gestes (lot 3) ;
 * - `partage-des-calendriers` : partage chaque calendrier de classe à ses
 *   professeurs et colleurs, en lecture (lot 2). Chaque nuit, comme les
 *   rôles : le partage suit les affectations.
 */
import { and, asc, eq, isNotNull } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes } from '@/db/schema';
import type { ContexteDeTache } from '@/lib/taches/contexte';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { pousserLaClasse } from '@/lib/sis/calendrier-de-la-classe';
import { partagerLesCalendriers } from '@/lib/sis/partage-des-calendriers';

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

export async function partageDesCalendriers(ctx: ContexteDeTache): Promise<number> {
  return partagerLesCalendriers(ctx, await anneeEnCours());
}
