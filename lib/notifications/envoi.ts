/**
 * **Notifier** (chantier 0.04.7, lot 2) — le socle pousse lui-même aux
 * appareils des destinataires, par Web Push, avec la clé VAPID que le relais
 * employait : les abonnements déjà pris restent valables.
 *
 * Aucun courrier n'est déposé. Un appareil que le service de push ne connaît
 * plus (404, 410), ou dont il refuse l'abonnement (400, 403), s'efface : le
 * navigateur prend un abonnement neuf, et le rattache, à sa prochaine
 * ouverture.
 *
 * Un échec de notification ne défait jamais le geste qui l'a demandée.
 */
import webpush from 'web-push';
import { and, inArray, lt, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { notifications, notificationsAppareils, notificationsRattachements } from '@/db/schema';
import { urlDuSocle } from '@/lib/identite/mode';
import { logger } from '@/lib/logger';
import { charge, normaliser, type Notification } from './charge';

export type { Notification } from './charge';

/** Un téléphone éteint la nuit reçoit encore les avis du soir (le relais : une heure, C2). */
const DUREE_DE_VIE = 24 * 3600;
const PAR_LOT = 20;
/** Ce que la cloche garde (lot 3). */
const JOURS_GARDES = 60;

function cleVapid(): { publicKey: string; privateKey: string; subject: string } | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject: process.env.VAPID_SUBJECT?.trim() || urlDuSocle() };
}

export interface Bilan {
  envoyes: number;
  effaces: number;
  echecs: number;
}

/**
 * Notifie chaque compte de `adresses` : la notification se garde dans le
 * socle (la cloche), puis part à tous les appareils rattachés au compte.
 * `sujet` regroupe : une notification du même sujet remplace la précédente
 * sur l'appareil.
 */
export async function notifier(adresses: string[], notification: Notification, sujet?: string): Promise<Bilan> {
  const bilan: Bilan = { envoyes: 0, effaces: 0, echecs: 0 };
  const cibles = [...new Set(adresses.map((a) => a.trim().toLowerCase()).filter(Boolean))];
  if (cibles.length === 0) return bilan;
  const base = baseSis();
  const origine = urlDuSocle();
  const { titre, texte, lien } = normaliser(notification, origine);
  const gardees = await base
    .insert(notifications)
    .values(cibles.map((adresse) => ({ adresse, titre, texte, lien, sujet: sujet ?? null })))
    .returning({ id: notifications.id, adresse: notifications.adresse });
  const idDe = new Map(gardees.map((g) => [g.adresse, g.id]));
  await base
    .delete(notifications)
    .where(and(inArray(notifications.adresse, cibles), lt(notifications.creeLe, sql`now() - make_interval(days => ${JOURS_GARDES})`)));

  const cle = cleVapid();
  if (!cle) {
    logger.warn('Notifications : clé VAPID absente, rien n’est envoyé');
    return bilan;
  }

  const lignes = await base
    .select({
      id: notificationsAppareils.id,
      endpoint: notificationsAppareils.endpoint,
      p256dh: notificationsAppareils.p256dh,
      auth: notificationsAppareils.auth,
      adresse: notificationsRattachements.adresse,
      comptes: sql<number>`(SELECT count(*) FROM notifications_rattachements r WHERE r.appareil = ${notificationsAppareils.id})`.mapWith(Number)
    })
    .from(notificationsRattachements)
    .innerJoin(notificationsAppareils, sql`${notificationsAppareils.id} = ${notificationsRattachements.appareil}`)
    .where(inArray(notificationsRattachements.adresse, cibles));

  const effaces = new Set<number>();
  const envoyes = new Set<number>();

  for (let i = 0; i < lignes.length; i += PAR_LOT) {
    await Promise.all(
      lignes.slice(i, i + PAR_LOT).map(async (l) => {
        if (effaces.has(l.id)) return;
        try {
          await webpush.sendNotification(
            { endpoint: l.endpoint, keys: { p256dh: l.p256dh, auth: l.auth } },
            JSON.stringify(charge(notification, l.adresse, { origine, plusieurs: l.comptes > 1, sujet, id: idDe.get(l.adresse) })),
            { TTL: DUREE_DE_VIE, urgency: 'high', vapidDetails: cle }
          );
          envoyes.add(l.id);
          bilan.envoyes++;
        } catch (error) {
          const statut = (error as { statusCode?: number }).statusCode ?? 0;
          // 404, 410 : l'abonnement n'existe plus. 400, 403 : le service refuse cet abonnement-ci
          // (une autre clé, un jeton qu'il n'admet pas) — il ne servira plus ; le navigateur, à sa
          // prochaine ouverture, en prend un neuf et le rattache (0.04.8).
          if (statut === 404 || statut === 410 || statut === 400 || statut === 403) effaces.add(l.id);
          if (statut !== 404 && statut !== 410) {
            bilan.echecs++;
            const motif = String((error as { body?: unknown }).body ?? '').slice(0, 200);
            logger.warn('Notifications : envoi refusé', { statut, service: new URL(l.endpoint).host, appareil: l.id, motif });
          }
        }
      })
    );
  }

  if (effaces.size) {
    await base.delete(notificationsAppareils).where(inArray(notificationsAppareils.id, [...effaces]));
    bilan.effaces = effaces.size;
  }
  if (envoyes.size) {
    await base.update(notificationsAppareils).set({ envoyeLe: sql`now()` }).where(inArray(notificationsAppareils.id, [...envoyes]));
  }
  return bilan;
}
