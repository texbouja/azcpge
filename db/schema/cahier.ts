/**
 * **Le cahier de textes** (chantier 0.25) — une entrée par séance de cours ou
 * de TP, écrite par qui la tient, contrôlée en lecture seule par la
 * direction. La séance dit la classe, la matière et le jour : rien n'en est
 * recopié ici.
 */
import { date, index, integer, jsonb, pgTable, text } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';
import { seances } from './temps';

export type ModeDeCahier = 'markdown' | 'riche';

/**
 * **Une notion du contenu du jour** (0.25.1) — telle que le professeur l'a
 * choisie : son texte, et pour une notion du programme officiel, sa
 * référence. Sans référence, c'est un texte libre.
 */
export interface NotionDuCahier {
  texte: string;
  programme?: string;
  /** Le chapitre, puis le paragraphe. */
  chemin?: string[];
  genre?: 'titre' | 'notion';
}

export const cahierEntrees = pgTable('cahier_entrees', {
  seanceId: text('seance_id')
    .primaryKey()
    .references(() => seances.id, { onDelete: 'restrict' }),
  /** `markdown`, ou `riche` : le JSON de l'éditeur, tel qu'écrit. */
  mode: text('mode').$type<ModeDeCahier>().notNull(),
  /** Ce qui a été fait, avant 0.25.1 — s'efface en 0088. */
  contenu: text('contenu').notNull().default(''),
  /** Ce qui a été fait : les notions du jour (0.25.1). */
  notions: jsonb('notions').$type<NotionDuCahier[]>().notNull().default([]),
  /** Ce qui est donné. */
  travail: text('travail').notNull().default(''),
  /** Le jour où le travail est attendu, mural. */
  travailPour: date('travail_pour', { mode: 'string' }),
  auteur: text('auteur').notNull(),
  creeLe: instant('cree_le').notNull().defaultNow(),
  modifieeLe: instant('modifiee_le')
});

/** Le rappel du soir, une fois par séance. */
export const cahierRappels = pgTable('cahier_rappels', {
  seanceId: text('seance_id')
    .primaryKey()
    .references(() => seances.id, { onDelete: 'cascade' }),
  envoyeLe: instant('envoye_le').notNull()
});

/**
 * **Une pièce d'une entrée** — un fichier du Drive du centre, dans le dossier
 * du professeur ; son nom et son type se lisent dans Files.
 */
export const cahierPieces = pgTable(
  'cahier_pieces',
  {
    id: text('id').primaryKey(),
    seanceId: text('seance_id')
      .notNull()
      .references(() => cahierEntrees.seanceId, { onDelete: 'cascade' }),
    noeud: text('noeud').notNull(),
    rang: integer('rang').notNull(),
    ajouteeLe: instant('ajoutee_le').notNull().defaultNow()
  },
  (table) => [index('cahier_pieces_seance').on(table.seanceId, table.rang)]
);
