/**
 * **Les appareils qui reçoivent les notifications** (chantier 0.04.7,
 * lot 2) — un navigateur par son abonnement Web Push, et les comptes qui s'y
 * rattachent. Un même Chrome sert plusieurs comptes : chacun s'y rattache,
 * aucun ne chasse l'autre.
 *
 * Migration : `db/migrations/0156-les-appareils.sql`.
 */
import { sql } from 'drizzle-orm';
import { bigint, pgTable, primaryKey, text } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';

export const notificationsAppareils = pgTable('notifications_appareils', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  creeLe: instant('cree_le')
    .notNull()
    .default(sql`now()`),
  vuLe: instant('vu_le')
    .notNull()
    .default(sql`now()`),
  envoyeLe: instant('envoye_le')
});

export const notificationsRattachements = pgTable(
  'notifications_rattachements',
  {
    appareil: bigint('appareil', { mode: 'number' })
      .notNull()
      .references(() => notificationsAppareils.id, { onDelete: 'cascade' }),
    adresse: text('adresse').notNull(),
    rattacheLe: instant('rattache_le')
      .notNull()
      .default(sql`now()`)
  },
  (table) => [primaryKey({ columns: [table.appareil, table.adresse] })]
);

/**
 * **Les notifications gardées** (lot 3) — celles du système disparaissent
 * trop vite. Une par destinataire, lue ou non, soixante jours.
 *
 * Migration : `db/migrations/0157-les-notifications-gardees.sql`.
 */
export const notifications = pgTable('notifications', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  adresse: text('adresse').notNull(),
  titre: text('titre').notNull(),
  texte: text('texte').notNull(),
  lien: text('lien'),
  sujet: text('sujet'),
  creeLe: instant('cree_le')
    .notNull()
    .default(sql`now()`),
  lueLe: instant('lue_le')
});
