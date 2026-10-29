/**
 * **Les notifications gardées d'un compte** (chantier 0.04.7, lot 3) — la
 * cloche du socle. L'heure se donne en heure murale du centre : un instant
 * n'a d'heure que si l'on dit où.
 */
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { notifications } from '@/db/schema';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';

export interface NotificationGardee {
  id: number;
  titre: string;
  texte: string;
  lien: string | null;
  /** Heure murale du centre, `AAAA-MM-JJ HH:MM`. */
  le: string;
  lue: boolean;
}

const LIMITE = 50;

export async function gardeesDe(adresse: string): Promise<{ notifications: NotificationGardee[]; nonLues: number }> {
  const base = baseSis();
  const { fuseau } = await lireLaConfiguration(base);
  const lignes = await base
    .select()
    .from(notifications)
    .where(eq(notifications.adresse, adresse))
    .orderBy(desc(notifications.creeLe), desc(notifications.id))
    .limit(LIMITE);
  const [{ n }] = await base
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(notifications)
    .where(and(eq(notifications.adresse, adresse), isNull(notifications.lueLe)));
  return {
    notifications: lignes.map((l) => ({
      id: l.id,
      titre: l.titre,
      texte: l.texte,
      lien: l.lien,
      le: heureMuraleDuCentre(new Date(l.creeLe), fuseau),
      lue: l.lueLe !== null
    })),
    nonLues: n
  };
}

/** Marque lues celles-ci, ou toutes ; jamais celles d'un autre compte. */
export async function marquerLues(adresse: string, ids?: number[]): Promise<void> {
  const qui = and(eq(notifications.adresse, adresse), isNull(notifications.lueLe));
  await baseSis()
    .update(notifications)
    .set({ lueLe: sql`now()` })
    .where(ids ? and(qui, inArray(notifications.id, ids)) : qui);
}
