/**
 * **Le mur** (chantier 0.34) — l'annonce, et le public qu'on lui a choisi.
 *
 * Elle garde de quoi refaire son lien (la matière d'un cours, la
 * publication, l'activité), jamais le lien lui-même : une adresse se
 * recompose, elle ne se recopie pas.
 *
 * Migration : `db/migrations/0126-le-mur.sql`.
 */
import { sql } from 'drizzle-orm';
import { index, jsonb, pgTable, primaryKey, text } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';
import { classes, matieres, personnes } from './personnes';
import { cohortes } from './cohortes';
import { lmsPublications } from './lms';

/**
 * `libre` : *Nouvelle annonce* ; `cours` : le bouton *Annonce* d'un cours ;
 * `publication` : *Prévenir*, à la publication ; `activite` : une activité formée.
 */
/** **La version en édition** d'une annonce parue (0.34.7) : ce que son auteur réécrit, avant de le publier. */
export interface EditionDAnnonce {
  titre: string;
  texte: string;
  classeIds: string[];
  eleves: string[];
  matieres: string[];
  professeurs: string[];
  enregistreeLe: string;
}

export type OrigineDAnnonce = 'libre' | 'cours' | 'publication' | 'activite';

export const lmsAnnonces = pgTable(
  'lms_annonces',
  {
    id: text('id').primaryKey(),
    /** L'adresse du centre de l'auteur. */
    auteur: text('auteur').notNull(),
    annee: text('annee').notNull(),
    origine: text('origine').$type<OrigineDAnnonce>().notNull(),
    /** Écrits pour une annonce libre ou d'un cours ; nuls pour une publication, une activité, qui ont les leurs. */
    titre: text('titre'),
    /** Tel qu'écrit : du Markdown, rendu à l'affichage. */
    texte: text('texte'),
    /** Le cours annoncé (avec les classes du public). */
    matiereId: text('matiere_id').references(() => matieres.id),
    publicationId: text('publication_id').references(() => lmsPublications.id, { onDelete: 'cascade' }),
    cohorteId: text('cohorte_id').references(() => cohortes.id, { onDelete: 'cascade' }),
    emiseLe: instant('emise_le')
      .notNull()
      .default(sql`now()`),
    retireeLe: instant('retiree_le'),
    /** Épinglée par le superStaff (0.34.3) : en tête du mur ; nulle, à sa place. */
    epingleeLe: instant('epinglee_le'),
    epingleePar: text('epinglee_par'),
    /** La dernière retouche de son auteur (0.34.3). */
    modifieeLe: instant('modifiee_le'),
    /** Ce que l'auteur réécrit, à part de ce que lit son public (0.34.7) ; *Publier* le recopie et la vide. */
    edition: jsonb('edition').$type<EditionDAnnonce>()
  },
  (table) => [index('lms_annonces_annee').on(table.annee, table.emiseLe), index('lms_annonces_auteur').on(table.auteur, table.annee)]
);

/** Une classe cochée en entier : ses élèves, ceux d'aujourd'hui et ceux qui viendront. */
export const lmsAnnoncesClasses = pgTable(
  'lms_annonces_classes',
  {
    annonceId: text('annonce_id')
      .notNull()
      .references(() => lmsAnnonces.id, { onDelete: 'cascade' }),
    classeId: text('classe_id')
      .notNull()
      .references(() => classes.id)
  },
  (table) => [primaryKey({ columns: [table.annonceId, table.classeId] }), index('lms_annonces_classes_classe').on(table.classeId)]
);

/** Une activité : ses membres et ses animateurs. */
export const lmsAnnoncesCohortes = pgTable(
  'lms_annonces_cohortes',
  {
    annonceId: text('annonce_id')
      .notNull()
      .references(() => lmsAnnonces.id, { onDelete: 'cascade' }),
    cohorteId: text('cohorte_id')
      .notNull()
      .references(() => cohortes.id, { onDelete: 'cascade' })
  },
  (table) => [primaryKey({ columns: [table.annonceId, table.cohorteId] }), index('lms_annonces_cohortes_cohorte').on(table.cohorteId)]
);

/** Une personne nommée : un élève d'une sélection partielle, un professeur. */
export const lmsAnnoncesPersonnes = pgTable(
  'lms_annonces_personnes',
  {
    annonceId: text('annonce_id')
      .notNull()
      .references(() => lmsAnnonces.id, { onDelete: 'cascade' }),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id)
  },
  (table) => [primaryKey({ columns: [table.annonceId, table.personneId] }), index('lms_annonces_personnes_personne').on(table.personneId)]
);
