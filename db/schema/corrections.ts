/**
 * **Les copies corrigées** (chantier 0.99, lot 4, migration 0214).
 *
 * Une copie d'un devoir, corrigée par Claude : le PDF corrigé vit dans les
 * Files du correcteur (`compte`, `noeud`), à côté du scan qu'il y a déposé.
 * `points` et `proposee` sont la proposition ; `rectifications`, ce que le
 * correcteur en a changé (lot 5, migration 0215). Le relevé se tient dans la
 * publication du devoir, et le correcteur le livre lui-même (xlsx).
 */
import { index, integer, jsonb, numeric, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { instant } from './colonnes';
import { personnes } from './personnes';
import { lmsPublications } from './lms';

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
    /** La publication du devoir, en Espaces communs : son sujet, son barème, et le relevé (lot 5). */
    publicationId: text('publication_id')
      .notNull()
      .references(() => lmsPublications.id, { onDelete: 'cascade' }),
    /** L'élève, lu sur la copie. */
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id),
    /** Le professeur dont le dossier porte le scan : les copies sont brassées. */
    correcteurId: text('correcteur_id')
      .notNull()
      .references(() => personnes.id),
    compte: text('compte').notNull(),
    /** Le PDF corrigé ; une note saisie peut n'en avoir aucun (lot 15, migration 0222). */
    noeud: text('noeud'),
    /** Le scan déposé ; une note saisie n'en a pas. */
    scan: text('scan'),
    points: jsonb('points').$type<PointsDUneQuestion[]>().notNull(),
    proposee: numeric('proposee', { precision: 6, scale: 2 }).notNull(),
    /** Ce que la correction a signalé au correcteur. */
    aVerifier: jsonb('a_verifier').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    proposeeLe: instant('proposee_le')
      .notNull()
      .default(sql`now()`),
    /** Ce que le correcteur a reporté, question par question : les points qu'il retient là où il s'écarte de la proposition. */
    rectifications: jsonb('rectifications').$type<Record<string, number>>().notNull().default(sql`'{}'::jsonb`),
    /** Le poids du PDF corrigé (lot 7, migration 0218) : ce qu'il prend au budget des copies. */
    octets: integer('octets'),
    /** Le PDF corrigé supprimé (lot 7) : la ligne reste, le relevé avec elle. */
    supprimeLe: instant('supprime_le'),
    /** **La note saisie** (lot 15, migration 0222) : la note globale d'une copie sans détail par question. */
    noteSaisie: numeric('note_saisie', { precision: 6, scale: 2 })
  },
  (table) => [
    uniqueIndex('copies_corrigees_publication_eleve').on(table.publicationId, table.personneId),
    index('copies_corrigees_correcteur').on(table.correcteurId)
  ]
);

/**
 * **Un scan déposé** (lot 6, migration 0217) : importé dans la publication du
 * devoir, allégé, rangé dans son dossier `Copies`. Qui le dépose en est le
 * correcteur. La tâche de correction lit ici ce qu'elle a à faire.
 */
export const copiesDeposees = pgTable(
  'copies_deposees',
  {
    id: text('id').primaryKey(),
    publicationId: text('publication_id')
      .notNull()
      .references(() => lmsPublications.id, { onDelete: 'cascade' }),
    correcteurId: text('correcteur_id')
      .notNull()
      .references(() => personnes.id),
    compte: text('compte').notNull(),
    noeud: text('noeud').notNull(),
    nom: text('nom').notNull(),
    octetsRecus: integer('octets_recus').notNull(),
    octets: integer('octets').notNull(),
    deposeeLe: instant('deposee_le')
      .notNull()
      .default(sql`now()`),
    /** Le scan supprimé (lot 7) : une fois la copie acceptée, ou avec les copies du devoir. */
    supprimeLe: instant('supprime_le'),
    /** La copie corrigée que ce scan remplace (lot 10, migration 0219) : un scan refait, complété, remis en ordre. */
    remplace: text('remplace'),
    /** La copie au relevé que ce scan double (lot 16, migration 0223) : la tâche l'a reconnu, le correcteur choisit. */
    doublonDe: text('doublon_de'),
    /** La note que donnerait ce scan, corrigé, s'il remplaçait la copie. */
    doublonNote: numeric('doublon_note', { precision: 6, scale: 2 })
  },
  (table) => [uniqueIndex('copies_deposees_nom').on(table.publicationId, table.nom), index('copies_deposees_correcteur').on(table.correcteurId)]
);

/**
 * **La fourchette d'un devoir** (lot 13, migration 0220) : la note minimale et
 * la note maximale sur 20 où l'harmonisation amène ses copies, commune à ses
 * correcteurs. Vide, ou sans l'une des bornes, la note est ramenée au barème
 * — celui du document, ou celui que les correcteurs ont posé.
 */
export const fourchettesDesCopies = pgTable('fourchettes_des_copies', {
  publicationId: text('publication_id')
    .primaryKey()
    .references(() => lmsPublications.id, { onDelete: 'cascade' }),
  noteMin20: numeric('note_min_20', { precision: 4, scale: 2 }),
  noteMax20: numeric('note_max_20', { precision: 4, scale: 2 }),
  /** Le total des points retenu (lot 14, migration 0221) ; vide, celui du document. Sans fourchette entière seulement. */
  bareme: numeric('bareme', { precision: 6, scale: 2 }),
  modifieePar: text('modifiee_par').references(() => personnes.id),
  modifieeLe: instant('modifiee_le')
    .notNull()
    .default(sql`now()`)
});

/**
 * **Le journal des modifications des copies** (lot 15, migration 0222) : une
 * note saisie, une note changée, par qui et quand. Le serveur seul le tient ;
 * l'interface ne le montre pas. Sans clé étrangère : il survit à la copie.
 */
export const modificationsDesCopies = pgTable(
  'modifications_des_copies',
  {
    id: text('id').primaryKey(),
    publicationId: text('publication_id').notNull(),
    copieId: text('copie_id').notNull(),
    eleveId: text('eleve_id').notNull(),
    auteurId: text('auteur_id').notNull(),
    /** `saisie` (une note ajoutée), `note` (une note globale changée), `questions` (des points changés). */
    genre: text('genre').notNull(),
    avant: jsonb('avant'),
    apres: jsonb('apres').notNull(),
    le: instant('le')
      .notNull()
      .default(sql`now()`)
  },
  (table) => [index('modifications_des_copies_publication').on(table.publicationId, table.le)]
);
