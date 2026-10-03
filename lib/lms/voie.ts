import { eq } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { collesVoies } from '@/db/schema';

type Base = ReturnType<typeof baseSis>;

/**
 * **La voie de publication d'un colleur** (chantier 0.22.2, lot 3).
 *
 * - `intention` : le colleur publie ses rapports quand il le juge bon ;
 * - `fin_de_semaine` : la clôture publie le rapport sans l'énoncé ; le
 *   colleur rend ses rapports complets en fin de semaine, samedi 14 h pour
 *   échéance.
 *
 * Sans choix, `fin_de_semaine` : l'élève a sa note aussitôt, et rien ne fuit.
 */
export const VOIES = ['intention', 'fin_de_semaine'] as const;
export type Voie = (typeof VOIES)[number];
export const VOIE_PAR_DEFAUT: Voie = 'fin_de_semaine';

export const estUneVoie = (v: unknown): v is Voie => typeof v === 'string' && (VOIES as readonly string[]).includes(v);

export async function laVoie(base: Base, personneId: string): Promise<{ voie: Voie; choisie: boolean }> {
  const [ligne] = await base.select({ voie: collesVoies.voie }).from(collesVoies).where(eq(collesVoies.personneId, personneId)).limit(1);
  return ligne && estUneVoie(ligne.voie) ? { voie: ligne.voie, choisie: true } : { voie: VOIE_PAR_DEFAUT, choisie: false };
}

export async function poserLaVoie(base: Base, personneId: string, voie: Voie): Promise<void> {
  await base
    .insert(collesVoies)
    .values({ personneId, voie })
    .onConflictDoUpdate({ target: collesVoies.personneId, set: { voie, modifieLe: new Date() } });
}
