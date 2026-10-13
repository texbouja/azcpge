/**
 * **Les marque-pages de la liseuse PDF** (chantier 0.37) — ceux du lecteur,
 * sur une page d'un document (`piece:<id>`). Rien d'autre : la section se lit
 * dans le sommaire du PDF.
 *
 * Migration : `db/migrations/0132-les-marque-pages.sql`.
 */
import { sql } from 'drizzle-orm';
import { integer, pgTable, primaryKey, text } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';

export const lmsMarquePages = pgTable(
  'lms_marque_pages',
  {
    adresse: text('adresse').notNull(),
    document: text('document').notNull(),
    page: integer('page').notNull(),
    poseLe: instant('pose_le')
      .notNull()
      .default(sql`now()`)
  },
  (table) => [primaryKey({ columns: [table.adresse, table.document, table.page] })]
);
