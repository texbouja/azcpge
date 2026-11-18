/**
 * **Les cohortes** (chantier 0.14) — des élèves attachés à une activité :
 * une nature, des animateurs, une période de vie, des droits. La classe,
 * elle, reste l'inscription. Migration : `db/migrations/0059-les-cohortes.sql`.
 *
 * **La série porte la partition** : toute cohorte en a une, et un élève
 * n'est que dans une cohorte de la série (clé composite des membres).
 */
import { boolean, date, foreignKey, index, pgTable, pgView, primaryKey, text, unique } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';
import { classes, matieres, personnes } from './personnes';

/** Une nature, et ce qu'elle donne à la naissance d'une cohorte. */
export const cohortesNatures = pgTable('cohortes_natures', {
  /** `colle`, `simulation`, `tp`, `soutien`. */
  id: text('id').primaryKey(),
  /** Formée par la direction, dans Scolarité ; sinon par le professeur, dans le LMS. */
  officielle: boolean('officielle').notNull(),
  /** Faux pour la simulation de l'oral : hors notes, moyennes, bulletin. */
  evaluee: boolean('evaluee').notNull(),
  /** `editer` | `lire` | `commenter`. */
  droitMembres: text('droit_membres').notNull(),
  droitAnimateurs: text('droit_animateurs').notNull()
});

export const cohortesSeries = pgTable(
  'cohortes_series',
  {
    id: text('id').primaryKey(),
    annee: text('annee').notNull(),
    nature: text('nature')
      .notNull()
      .references(() => cohortesNatures.id),
    libelle: text('libelle').notNull(),
    creePar: text('cree_par').notNull(),
    creeLe: instant('cree_le').notNull()
  },
  (table) => [unique('cohortes_series_unique').on(table.annee, table.nature, table.libelle)]
);

export const cohortes = pgTable(
  'cohortes',
  {
    id: text('id').primaryKey(),
    annee: text('annee').notNull(),
    serieId: text('serie_id')
      .notNull()
      .references(() => cohortesSeries.id),
    /** `G3`, « Soutien maths ». */
    nom: text('nom').notNull(),
    /** La période de vie, en jours muraux. */
    debutLe: date('debut_le').notNull(),
    finLe: date('fin_le').notNull(),
    /** `officielle` | `professeur`. */
    origine: text('origine').notNull(),
    /** `liste` | `classe` — les élèves des classes, lus, jamais recopiés. */
    membresPar: text('membres_par').notNull(),
    droitMembres: text('droit_membres').notNull(),
    droitAnimateurs: text('droit_animateurs').notNull(),
    /** La matière d'une cohorte de professeur ; vide pour les officielles (0068). */
    matiereId: text('matiere_id').references(() => matieres.id),
    /** Les objectifs d'une activité, en Markdown, tels que l'auteur les a écrits (0168). */
    objectifs: text('objectifs').notNull().default(''),
    /** Tenue par des séances en présentiel (0.20.10, migration 0184) : elle seule est une nature de l'Agenda. */
    presentiel: boolean('presentiel').notNull().default(false),
    /** Ouverte aux quiz (0.68.2, migration 0190) : un DS, devoir sur table, ne l'est pas. */
    quiz: boolean('quiz').notNull().default(false),
    creePar: text('cree_par').notNull(),
    creeLe: instant('cree_le').notNull()
  },
  (table) => [
    unique('cohortes_nom_unique').on(table.serieId, table.nom),
    unique('cohortes_serie_cle').on(table.id, table.serieId),
    index('cohortes_annee').on(table.annee)
  ]
);

export const cohortesClasses = pgTable(
  'cohortes_classes',
  {
    cohorteId: text('cohorte_id')
      .notNull()
      .references(() => cohortes.id, { onDelete: 'cascade' }),
    classeId: text('classe_id')
      .notNull()
      .references(() => classes.id)
  },
  (table) => [primaryKey({ columns: [table.cohorteId, table.classeId] })]
);

export const cohortesMembres = pgTable(
  'cohortes_membres',
  {
    cohorteId: text('cohorte_id').notNull(),
    /** La série de la cohorte, tenue par la clé composite : c'est la partition. */
    serieId: text('serie_id').notNull(),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id)
  },
  (table) => [
    primaryKey({ columns: [table.cohorteId, table.personneId] }),
    foreignKey({ name: 'cohortes_membres_cohorte', columns: [table.cohorteId, table.serieId], foreignColumns: [cohortes.id, cohortes.serieId] })
      .onDelete('cascade')
      .onUpdate('cascade'),
    unique('cohortes_membres_partition').on(table.serieId, table.personneId)
  ]
);

export const cohortesAnimateurs = pgTable(
  'cohortes_animateurs',
  {
    cohorteId: text('cohorte_id')
      .notNull()
      .references(() => cohortes.id, { onDelete: 'cascade' }),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id)
  },
  (table) => [primaryKey({ columns: [table.cohorteId, table.personneId] })]
);

/**
 * **Qui est dans quel groupe de colle** (0.14, lot 2) — une lecture, deux
 * formes : les cohortes pour une classe qui a sa série *Colle*, l'inscription
 * sinon. Définie par la migration 0060 ; `cohorteId` est nul pour l'ancienne
 * forme.
 */
export const groupesDeColle = pgView('groupes_de_colle', {
  annee: text('annee').notNull(),
  classeId: text('classe_id').notNull(),
  personneId: text('personne_id').notNull(),
  groupe: text('groupe').notNull(),
  cohorteId: text('cohorte_id')
}).existing();

/** **Qui est dans quel groupe, par nature de série** (0060, 0062) : colle, TP. */
export const groupesDeSerie = pgView('groupes_de_serie', {
  nature: text('nature').notNull(),
  annee: text('annee').notNull(),
  classeId: text('classe_id').notNull(),
  personneId: text('personne_id').notNull(),
  groupe: text('groupe').notNull(),
  cohorteId: text('cohorte_id')
}).existing();

export const periodesCohortes = pgTable(
  'periodes_cohortes',
  {
    periodeId: text('periode_id').notNull(),
    cohorteId: text('cohorte_id')
      .notNull()
      .references(() => cohortes.id)
  },
  (table) => [primaryKey({ columns: [table.periodeId, table.cohorteId] })]
);

/** **Les élèves nommés d'un rattrapage de colle** (0.22.16, migration 0179) : à côté de ses groupes, ou à leur place. */
export const periodesEleves = pgTable(
  'periodes_eleves',
  {
    periodeId: text('periode_id').notNull(),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id)
  },
  (table) => [primaryKey({ columns: [table.periodeId, table.personneId] })]
);

/**
 * **Ce qu'une place dans une cohorte ouvre** (0.14, lot 3) — le jumeau de
 * `rbac_liens` : par nature, à ses animateurs ou à ses membres, écran par
 * écran. `cohorte` : les élèves de la cohorte ; `soi` : la personne.
 */
export const rbacCohortes = pgTable(
  'rbac_cohortes',
  {
    nature: text('nature')
      .notNull()
      .references(() => cohortesNatures.id),
    /** `animateur` | `membre`. */
    qualite: text('qualite').notNull(),
    ecran: text('ecran').notNull(),
    action: text('action').notNull(),
    /** `cohorte` | `soi`. */
    etendue: text('etendue').notNull()
  },
  (table) => [primaryKey({ columns: [table.nature, table.qualite, table.ecran, table.action] })]
);

