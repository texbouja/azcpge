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
