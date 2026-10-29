/**
 * **Le registre des appareils** (chantier 0.04.7, lot 2).
 *
 * Un navigateur s'enregistre par son abonnement Web Push ; chaque compte qui
 * y active les notifications s'y rattache. S'inscrire de nouveau ne fait que
 * rafraîchir les clés et la date : rien n'expire, rien ne se vérifie auprès
 * d'un tiers. Se désactiver détache un compte ; l'appareil part avec son
 * dernier compte.
 */
import { and, eq, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { notificationsAppareils, notificationsRattachements } from '@/db/schema';

export interface Abonnement {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** L'abonnement tel que le navigateur le rend (`PushSubscription.toJSON()`), ou `null`. */
export function abonnementLu(corps: unknown): Abonnement | null {
  if (!corps || typeof corps !== 'object') return null;
  const { endpoint, keys } = corps as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof endpoint !== 'string' || !/^https:\/\/[^\s/]+\//.test(endpoint) || endpoint.length > 2048) return null;
  if (typeof keys?.p256dh !== 'string' || typeof keys?.auth !== 'string') return null;
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(keys.p256dh) || !/^[A-Za-z0-9_-]{8,100}$/.test(keys.auth)) return null;
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}

/** Rattache un compte à ce navigateur, qu'il découvre ou retrouve. */
export async function inscrire(adresse: string, abonnement: Abonnement): Promise<void> {
  const base = baseSis();
  const [appareil] = await base
    .insert(notificationsAppareils)
    .values({ endpoint: abonnement.endpoint, p256dh: abonnement.keys.p256dh, auth: abonnement.keys.auth })
    .onConflictDoUpdate({
      target: notificationsAppareils.endpoint,
      set: { p256dh: abonnement.keys.p256dh, auth: abonnement.keys.auth, vuLe: sql`now()` }
    })
    .returning({ id: notificationsAppareils.id });
  await base.insert(notificationsRattachements).values({ appareil: appareil.id, adresse }).onConflictDoNothing();
}

/** Détache un compte de ce navigateur ; l'appareil s'efface s'il ne sert plus personne. */
export async function detacher(adresse: string, endpoint: string): Promise<void> {
  const base = baseSis();
  const [appareil] = await base
    .select({ id: notificationsAppareils.id })
    .from(notificationsAppareils)
    .where(eq(notificationsAppareils.endpoint, endpoint));
  if (!appareil) return;
  await base
    .delete(notificationsRattachements)
    .where(and(eq(notificationsRattachements.appareil, appareil.id), eq(notificationsRattachements.adresse, adresse)));
  await base.execute(sql`
    DELETE FROM notifications_appareils a
    WHERE a.id = ${appareil.id}
      AND NOT EXISTS (SELECT 1 FROM notifications_rattachements r WHERE r.appareil = a.id)`);
}

/** Ce navigateur est-il rattaché à ce compte ? */
export async function estRattache(adresse: string, endpoint: string): Promise<boolean> {
  const lignes = await baseSis()
    .select({ id: notificationsAppareils.id })
    .from(notificationsAppareils)
    .innerJoin(notificationsRattachements, eq(notificationsRattachements.appareil, notificationsAppareils.id))
    .where(and(eq(notificationsAppareils.endpoint, endpoint), eq(notificationsRattachements.adresse, adresse)));
  return lignes.length > 0;
}
