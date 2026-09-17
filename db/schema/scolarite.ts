/**
 * Le temps de la scolarité — sa borne la plus grossière.
 *
 * **Le trimestre est l'unité de temps de la scolarité.** Les trois bornes du
 * centre sont reprises du non-temporel cpgesis (T5.2) : elles servent de
 * référence à l'année, et les écrans du métier (0.03) s'y accrocheront. Le
 * temporel de cpgesis — séances, règles, périodes — n'entre pas dans ce
 * chantier.
 *
 * `debut` et `fin` sont en **heure murale** : l'horloge du couloir, jamais un
 * instant. Un trimestre qui porterait un fuseau se décalerait d'une heure au
 * retour du Maroc au GMT.
 */
import { integer, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { heureMurale } from './colonnes';

export const trimestres = pgTable(
  'trimestres',
  {
    id: text('id').primaryKey(),
    annee: text('annee').notNull(),
    rang: integer('rang').notNull(),
    debut: heureMurale('debut').notNull(),
    fin: heureMurale('fin').notNull()
  },
  (table) => [uniqueIndex('trimestres_annee_rang').on(table.annee, table.rang)]
);