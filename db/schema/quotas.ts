import { bigint, boolean, pgTable, text } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { instant } from './colonnes';

/**
 * **La dernière mesure du quota du socle**, par personne (0.10.4, lot 2) :
 * ses fichiers (*Files*) et ses pièces du LMS, en octets. Réécrite à chaque
 * mesure ; la jauge la lit.
 */
export const quotasMesures = pgTable('quotas_mesures', {
  adresse: text('adresse').primaryKey(),
  files: bigint('files', { mode: 'number' }).notNull(),
  lms: bigint('lms', { mode: 'number' }).notNull(),
  mesureeLe: instant('mesuree_le')
    .notNull()
    .default(sql`now()`),
  /** Un dépôt ou un retrait l'a rendue fausse : la lecture suivante mesure à nouveau (lot 4). */
  aRefaire: boolean('a_refaire').notNull().default(false)
});

/**
 * **Le plafond propre à une personne** (0.10.4, lot 5) : il l'emporte sur
 * celui de son statut. `quota` — le quota du socle ; `plafond` — celui de
 * Stalwart, courrier compris. L'un ou l'autre peut manquer.
 */
export const quotasPersonnels = pgTable('quotas_personnels', {
  adresse: text('adresse').primaryKey(),
  quota: bigint('quota', { mode: 'number' }),
  plafond: bigint('plafond', { mode: 'number' }),
  posePar: text('pose_par').notNull(),
  poseLe: instant('pose_le')
    .notNull()
    .default(sql`now()`)
});
