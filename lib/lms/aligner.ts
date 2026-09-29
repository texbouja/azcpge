import { inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { personnes } from '@/db/schema';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { fonctionDeLaPersonne, lireFonctions } from '@/lib/sis/fonctions';
import { alignerLesGroupes } from '@/lib/lms/annuaire';
import { groupesVoulusPour, lireLesGroupesTenus } from '@/lib/lms/groupes-en-base';
import { logger } from '@/lib/logger';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Réaligne les groupes de quelques personnes** après un geste qui change ce
 * qu'elles enseignent ou étudient — une affectation, un transfert.
 *
 * Ne jette pas : le geste en base est fait, et un annuaire qui refuse ne doit
 * pas le défaire. Le refus se rend en réserve, que la route transmet à l'écran.
 */
export async function alignerLesGroupesDe(
  creds: StalwartCredentials,
  base: Base,
  personneIds: string[],
  anneeCourante: string
): Promise<string[]> {
  if (personneIds.length === 0) return [];

  const reserves: string[] = [];

  try {
    const [lignes, fonctions, tenus] = await Promise.all([
      base.select({ id: personnes.id, email: personnes.email, statut: personnes.statut }).from(personnes).where(inArray(personnes.id, personneIds)),
      lireFonctions(),
      lireLesGroupesTenus(base)
    ]);

    for (const personne of lignes) {
      const fonction = fonctionDeLaPersonne(personne, fonctions);
      const voulus = await groupesVoulusPour(base, personne.id, fonction, anneeCourante);
      const resultat = await alignerLesGroupes(creds, personne.email, voulus, tenus);
      reserves.push(...resultat.reserves);
    }
  } catch (error) {
    logger.warn('LMS : les groupes n’ont pas pu s’aligner', {
      error: error instanceof Error ? error.message : 'inconnu'
    });
    reserves.push('groupes_non_alignes');
  }

  return [...new Set(reserves)];
}
