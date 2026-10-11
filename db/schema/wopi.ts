/**
 * **Les verrous des documents** (chantier 0.50) — ceux que l'éditeur de
 * documents pose par WOPI, qu'un FileNode ne sait pas porter.
 *
 * Migration : `db/migrations/0127-les-verrous-des-documents.sql`.
 */
import { pgTable, primaryKey, text } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';

export const wopiVerrous = pgTable(
  'wopi_verrous',
  {
    /** Le compte JMAP qui porte le document. */
    compte: text('compte').notNull(),
    /** Le FileNode. */
    fichier: text('fichier').notNull(),
    /** Nul : libre. */
    verrou: text('verrou'),
    expireLe: instant('expire_le')
  },
  (table) => [primaryKey({ columns: [table.compte, table.fichier] })]
);
