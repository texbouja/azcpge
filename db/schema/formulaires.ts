/**
 * **Les formulaires** (chantier 0.68) — sondages du Mur, quiz du LMS : la
 * définition (SurveyJS), ses versions, son public, ses réponses. Migration :
 * `db/migrations/0186-les-formulaires.sql`.
 */
import { sql } from 'drizzle-orm';
import { boolean, integer, jsonb, numeric, pgTable, primaryKey, text } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';
import { classes, matieres, personnes } from './personnes';
import { cohortes } from './cohortes';

export const formulaires = pgTable('formulaires', {
  id: text('id').primaryKey(),
  nature: text('nature').notNull().$type<'sondage' | 'quiz'>(),
  espace: text('espace').notNull().$type<'mur' | 'lms'>(),
  categorie: text('categorie'),
  annee: text('annee').notNull(),
  auteur: text('auteur').notNull(),
  titre: text('titre').notNull(),
  /** L'accueil d'un quiz (0188) : ce qu'il évalue, ce qu'il suppose acquis. */
  description: text('description'),
  prerequis: text('prerequis'),
  matiereId: text('matiere_id').references(() => matieres.id),
  definition: jsonb('definition').notNull(),
  version: integer('version').notNull().default(1),
  anonyme: boolean('anonyme').notNull().default(false),
  modifiable: boolean('modifiable').notNull().default(true),
  correction: text('correction').notNull().default('a_la_fermeture').$type<'aussitot' | 'a_la_fermeture' | 'jamais'>(),
  ouvreLe: instant('ouvre_le'),
  fermeLe: instant('ferme_le'),
  publieLe: instant('publie_le'),
  retireLe: instant('retire_le'),
  creeLe: instant('cree_le')
    .notNull()
    .default(sql`now()`),
  modifieLe: instant('modifie_le')
});

export const formulairesVersions = pgTable(
  'formulaires_versions',
  {
    formulaireId: text('formulaire_id')
      .notNull()
      .references(() => formulaires.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    definition: jsonb('definition').notNull(),
    poseeLe: instant('posee_le')
      .notNull()
      .default(sql`now()`)
  },
  (t) => [primaryKey({ columns: [t.formulaireId, t.version] })]
);

export const formulairesClasses = pgTable(
  'formulaires_classes',
  {
    formulaireId: text('formulaire_id')
      .notNull()
      .references(() => formulaires.id, { onDelete: 'cascade' }),
    classeId: text('classe_id')
      .notNull()
      .references(() => classes.id)
  },
  (t) => [primaryKey({ columns: [t.formulaireId, t.classeId] })]
);

export const formulairesCohortes = pgTable(
  'formulaires_cohortes',
  {
    formulaireId: text('formulaire_id')
      .notNull()
      .references(() => formulaires.id, { onDelete: 'cascade' }),
    cohorteId: text('cohorte_id')
      .notNull()
      .references(() => cohortes.id, { onDelete: 'cascade' })
  },
  (t) => [primaryKey({ columns: [t.formulaireId, t.cohorteId] })]
);

export const formulairesPersonnes = pgTable(
  'formulaires_personnes',
  {
    formulaireId: text('formulaire_id')
      .notNull()
      .references(() => formulaires.id, { onDelete: 'cascade' }),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id, { onDelete: 'cascade' })
  },
  (t) => [primaryKey({ columns: [t.formulaireId, t.personneId] })]
);

export const formulairesReponses = pgTable('formulaires_reponses', {
  id: text('id').primaryKey(),
  formulaireId: text('formulaire_id')
    .notNull()
    .references(() => formulaires.id, { onDelete: 'cascade' }),
  version: integer('version').notNull(),
  /** Nul pour un formulaire anonyme. */
  personneId: text('personne_id').references(() => personnes.id, { onDelete: 'cascade' }),
  donnees: jsonb('donnees').notNull(),
  bonnes: integer('bonnes'),
  total: integer('total'),
  note: numeric('note', { precision: 5, scale: 2 }),
  /** Les points obtenus, le barème, et les points par question (0.68.2, 0189). */
  points: numeric('points', { precision: 7, scale: 2 }),
  bareme: numeric('bareme', { precision: 7, scale: 2 }),
  detail: jsonb('detail').$type<Record<string, number>>(),
  soumiseLe: instant('soumise_le')
    .notNull()
    .default(sql`now()`),
  modifieeLe: instant('modifiee_le')
});

export const formulairesParticipations = pgTable(
  'formulaires_participations',
  {
    formulaireId: text('formulaire_id')
      .notNull()
      .references(() => formulaires.id, { onDelete: 'cascade' }),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id, { onDelete: 'cascade' }),
    reponduLe: instant('repondu_le')
      .notNull()
      .default(sql`now()`)
  },
  (t) => [primaryKey({ columns: [t.formulaireId, t.personneId] })]
);
