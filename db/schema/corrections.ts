/**
 * **Les copies corrigées** (chantier 0.99, lot 4, migration 0214).
 *
 * Une copie d'un devoir, corrigée par Claude : le PDF corrigé vit dans les
 * Files du correcteur (`compte`, `noeud`), à côté du scan qu'il y a déposé.
 * `points` et `proposee` sont la proposition ; `valeur` est ce que le
 * correcteur a validé. **Livrer** écrit la note dans `notes`, à son nom :
 * jusque-là, rien n'a quitté son paquet.
 */
import { index, jsonb, numeric, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { instant } from './colonnes';
import { personnes } from './personnes';
import { devoirs } from './temps';

/** Une question de la proposition : ses points, sur son barème. */
export interface PointsDUneQuestion {
  question: string;
  points: number;
  bareme: number;
}

export const copiesCorrigees = pgTable(
  'copies_corrigees',
  {
    id: text('id').primaryKey(),
    devoirId: text('devoir_id')
      .notNull()
      .references(() => devoirs.id, { onDelete: 'cascade' }),
    /** L'élève, lu sur la copie. */
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id),
    /** Le professeur dont le dossier porte le scan : les copies sont brassées. */
    correcteurId: text('correcteur_id')
      .notNull()
      .references(() => personnes.id),
    compte: text('compte').notNull(),
    /** Le PDF corrigé. */
    noeud: text('noeud').notNull(),
    /** Le scan déposé. */
    scan: text('scan').notNull(),
    points: jsonb('points').$type<PointsDUneQuestion[]>().notNull(),
    proposee: numeric('proposee', { precision: 6, scale: 2 }).notNull(),
    /** Ce que la correction a signalé au correcteur. */
    aVerifier: jsonb('a_verifier').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    proposeeLe: instant('proposee_le')
      .notNull()
      .default(sql`now()`),
    valeur: numeric('valeur', { precision: 6, scale: 2 }),
    valideeLe: instant('validee_le'),
    livreeLe: instant('livree_le')
  },
  (table) => [uniqueIndex('copies_corrigees_unique').on(table.devoirId, table.personneId), index('copies_corrigees_correcteur').on(table.correcteurId)]
);
