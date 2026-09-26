/**
 * **Les colles** (chantier 0.22).
 *
 * La grille de notation d'abord (lot 2) : ce que la direction décide pour
 * l'année, matière par matière. Le colloscope, ses exceptions et les
 * évaluations suivront, lot par lot.
 */
import { index, integer, numeric, pgTable, primaryKey, text, unique } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';
import { matieres, personnes } from './personnes';
import { periodes } from './temps';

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

/**
 * **La face d'un rattrapage de colle** — un événement `colle` de l'Agenda
 * (chantier 0.22, lot 4). La matière, les jours et la classe sont ceux de la
 * période ; ce qui lui est propre vit ici.
 */
export const collesRattrapages = pgTable('colles_rattrapages', {
  periodeId: text('periode_id')
    .primaryKey()
    .references(() => periodes.id, { onDelete: 'cascade' }),
  colleurId: text('colleur_id').references(() => personnes.id),
  salle: text('salle'),
  /** Vide tant que le rattrapage n'est pas publié. */
  publieLe: instant('publie_le'),
  publiePar: text('publie_par')
});

/** Les groupes de colle qu'un rattrapage vise, par leur nom dans la classe. */
export const periodesGroupesColle = pgTable(
  'periodes_groupes_colle',
  {
    periodeId: text('periode_id')
      .notNull()
      .references(() => periodes.id, { onDelete: 'cascade' }),
    groupe: text('groupe').notNull()
  },
  (table) => [primaryKey({ columns: [table.periodeId, table.groupe] })]
);
