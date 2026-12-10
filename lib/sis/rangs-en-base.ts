/**
 * **Les rangs d'un élève, lus en base** (16 nov. 2026) — pour *Mes classes*
 * et *Ma fiche* : par matière, et pour la moyenne de toutes les matières,
 * dans la classe et dans le niveau. Le calcul est pur
 * (`rangs-des-moyennes.ts`) ; ici, on lit les grilles du niveau entier.
 *
 * Pour l'élève (`rendusSeuls`), comme sa moyenne : les épreuves rendues
 * seules, sans quoi un rang laisserait deviner une note non rendue.
 */
import { eq } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { classes } from '@/db/schema';
import type { Portee } from '@/lib/sis/portee';
import type { TableauDesLiens } from '@/lib/sis/liens';
import { grillesDesMoyennes } from '@/lib/sis/moyennes-en-base';
import { lesRendus } from '@/lib/sis/suivi';
import { lesDispenses } from '@/lib/sis/dispenses';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { cleDeLaGrille, rangsDesMoyennes, rangsDesMoyennesGlobales, type RangsDeLEleve } from '@/lib/sis/rangs-des-moyennes';

type Base = ReturnType<typeof baseSis>;

export interface RangsLus {
  /** Le niveau de chaque classe : `MP`, `MPSI`… */
  niveauDe: Map<string, string>;
  /** Le rang de l'année d'un élève dans une matière de sa classe. */
  dansLaMatiere: (classeId: string, matiereId: string, personneId: string) => RangsDeLEleve | null;
  /** Ses rangs globaux, par pondération (`''` : sans coefficients). */
  globaux: (personneId: string) => Record<string, RangsDeLEleve>;
}

export async function lireLesRangs(
  base: Base,
  {
    annee,
    portee,
    tableau,
    rendusSeuls = false,
    ponderations,
    niveau
  }: {
    annee: string;
    portee: Portee;
    tableau: TableauDesLiens;
    rendusSeuls?: boolean;
    ponderations: Array<{ id: string; coefficients: Readonly<Record<string, number>> | null }>;
    /** Le seul niveau dont on lira les rangs : ses classes suffisent à les compter (0.13.9). */
    niveau?: string;
  }
): Promise<RangsLus> {
  const niveauDe = new Map((await base.select({ id: classes.id, niveau: classes.niveau }).from(classes).where(eq(classes.annee, annee))).map((c) => [c.id, c.niveau]));
  const classeIds = niveau === undefined ? undefined : [...niveauDe].filter(([, n]) => n === niveau).map(([id]) => id);
  const lues = await grillesDesMoyennes(base, { annee, portee: { ...portee, toutes: true }, tableau, classeIds });
  const toutes = rendusSeuls ? lues.map(lesRendus) : lues;
  const parMatiere = rangsDesMoyennes(toutes, niveauDe);
  const { reprisesDeDispense } = await lireLaConfiguration(base);
  const dispenses = Object.keys(reprisesDeDispense).length ? await lesDispenses(base, annee) : new Set<string>();
  const globaux = rangsDesMoyennesGlobales(toutes, niveauDe, ponderations, { dispenses, reprises: reprisesDeDispense });
  return {
    niveauDe,
    dansLaMatiere: (classeId, matiereId, personneId) => parMatiere.get(cleDeLaGrille({ classeId, matiereId }))?.['']?.[personneId] ?? null,
    globaux: (personneId) => globaux.get(personneId) ?? {}
  };
}
