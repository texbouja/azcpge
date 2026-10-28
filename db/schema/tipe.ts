/**
 * **Le TIPE** (chantier 0.90) — l'encadrement, le sujet de l'élève, ses
 * demandes, ses pièces, et les feuilles d'appel de la séance. Migration :
 * `db/migrations/0139-le-tipe.sql`.
 *
 * Les encadrants **par défaut** d'une classe ne s'écrivent nulle part : ce
 * sont ses professeurs des matières `tipe`, lus dans les affectations. Seuls
 * les encadrants **ajoutés** par la direction ont leur ligne.
 */
import { sql } from 'drizzle-orm';
import { bigint, index, pgTable, primaryKey, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';
import { matieres, personnes } from './personnes';
import { seances } from './temps';

export const tipeEncadrants = pgTable(
  'tipe_encadrants',
  {
    annee: text('annee').notNull(),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id),
    matiereId: text('matiere_id')
      .notNull()
      .references(() => matieres.id),
    /** L'adresse de qui l'a ajouté. */
    ajoutePar: text('ajoute_par').notNull(),
    ajouteLe: instant('ajoute_le')
      .notNull()
      .default(sql`now()`)
  },
  (table) => [primaryKey({ columns: [table.annee, table.personneId, table.matiereId] })]
);

/**
 * **Le sujet de l'élève** — son titre, qu'il écrit, et son encadrement, que
 * la direction pose en le cochant. Sans encadrant, la matière est vide aussi.
 */
export const tipeSujets = pgTable(
  'tipe_sujets',
  {
    annee: text('annee').notNull(),
    eleveId: text('eleve_id')
      .notNull()
      .references(() => personnes.id),
    titre: text('titre'),
    titreLe: instant('titre_le'),
    encadrantId: text('encadrant_id').references(() => personnes.id),
    matiereId: text('matiere_id').references(() => matieres.id),
    encadrePar: text('encadre_par'),
    encadreLe: instant('encadre_le')
  },
  (table) => [primaryKey({ columns: [table.annee, table.eleveId] }), index('tipe_sujets_encadrant').on(table.annee, table.encadrantId)]
);

/**
 * **Une demande d'encadrement** (0.90.2) : l'élève choisit un professeur,
 * qui répond ; une seule ouverte par élève. Celles de 0.90, des changements
 * de matière, n'avaient pas de professeur.
 */
export const tipeDemandes = pgTable(
  'tipe_demandes',
  {
    id: text('id').primaryKey(),
    annee: text('annee').notNull(),
    eleveId: text('eleve_id')
      .notNull()
      .references(() => personnes.id),
    /** La matière du professeur demandé. */
    matiereId: text('matiere_id')
      .notNull()
      .references(() => matieres.id),
    /** Le professeur demandé. */
    encadrantId: text('encadrant_id').references(() => personnes.id),
    demandeeLe: instant('demandee_le')
      .notNull()
      .default(sql`now()`),
    /** `acceptee` | `refusee` ; vide tant qu'elle attend. */
    issue: text('issue'),
    trancheePar: text('tranchee_par'),
    trancheeLe: instant('tranchee_le')
  },
  (table) => [
    uniqueIndex('tipe_demandes_une_ouverte').on(table.annee, table.eleveId).where(sql`issue IS NULL`),
    index('tipe_demandes_encadrant').on(table.annee, table.encadrantId).where(sql`issue IS NULL`)
  ]
);

/**
 * **Une pièce attachée par la carte** — le fichier vit dans le dossier TIPE
 * de l'élève (Drive du centre) ; la ligne dit que la carte l'a déposé.
 */
export const tipePieces = pgTable(
  'tipe_pieces',
  {
    id: text('id').primaryKey(),
    annee: text('annee').notNull(),
    eleveId: text('eleve_id')
      .notNull()
      .references(() => personnes.id),
    noeud: text('noeud').notNull(),
    nom: text('nom').notNull(),
    type: text('type'),
    taille: bigint('taille', { mode: 'number' }),
    deposeeLe: instant('deposee_le')
      .notNull()
      .default(sql`now()`)
  },
  (table) => [index('tipe_pieces_eleve').on(table.annee, table.eleveId)]
);

/** La feuille des élèves que personne n'encadre encore. */
export const FEUILLE_SANS_ENCADRANT = 'sans';

/**
 * **Une feuille d'appel de la séance TIPE** — une par encadrant (son id),
 * et `sans`. Chacune se valide et se rappelle à part.
 */
export const tipeFeuilles = pgTable(
  'tipe_feuilles',
  {
    seanceId: text('seance_id')
      .notNull()
      .references(() => seances.id, { onDelete: 'cascade' }),
    feuille: text('feuille').notNull(),
    appelLe: instant('appel_le'),
    appelPar: text('appel_par').references(() => personnes.id),
    rappelAppelLe: instant('rappel_appel_le')
  },
  (table) => [primaryKey({ columns: [table.seanceId, table.feuille] })]
);
