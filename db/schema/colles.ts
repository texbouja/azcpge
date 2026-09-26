/**
 * **Les colles** (chantier 0.22).
 *
 * La grille de notation d'abord (lot 2) : ce que la direction décide pour
 * l'année, matière par matière. Le colloscope, ses exceptions et les
 * évaluations suivront, lot par lot.
 */
import { index, integer, numeric, pgTable, text, unique } from 'drizzle-orm/pg-core';
import { matieres } from './personnes';

/**
 * **Une rubrique de la grille des colles** — « maîtrise du cours », sur 8.
 *
 * **La note d'une colle est la somme des rubriques** : aucune colonne de
 * total. L'identifiant d'une rubrique survit à ses corrections, parce que les
 * évaluations le référenceront.
 */
export const grilleColles = pgTable(
  'grille_colles',
  {
    id: text('id').primaryKey(),
    /** L'année scolaire — « 2026-2027 ». */
    annee: text('annee').notNull(),
    matiereId: text('matiere_id')
      .notNull()
      .references(() => matieres.id),
    rang: integer('rang').notNull(),
    libelle: text('libelle').notNull(),
    maximum: numeric('maximum', { precision: 5, scale: 2 }).notNull()
  },
  (table) => [
    unique('grille_colles_unique').on(table.annee, table.matiereId, table.libelle),
    index('grille_colles_matiere').on(table.annee, table.matiereId, table.rang)
  ]
);
