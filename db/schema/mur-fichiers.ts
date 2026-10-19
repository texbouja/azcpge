/**
 * **Les fichiers du Mur** (chantier 0.66) — ceux d'une annonce, d'un article
 * ou d'un tutoriel : rangés dans le compte `lms`, sous la racine *Mur*, servis
 * par le socle après ses règles de lecture. L'un d'eux peut être
 * l'illustration : sur la carte, et là où le texte écrit `![[illustration]]`.
 *
 * Migration : `db/migrations/0136-les-fichiers-du-mur.sql`.
 */
import { sql } from 'drizzle-orm';
import { bigint, boolean, index, pgTable, text } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';
import { lmsAnnonces } from './annonces';
import { lmsArticles } from './articles';

export const lmsMurFichiers = pgTable(
  'lms_mur_fichiers',
  {
    id: text('id').primaryKey(),
    annonceId: text('annonce_id').references(() => lmsAnnonces.id, { onDelete: 'cascade' }),
    articleId: text('article_id').references(() => lmsArticles.id, { onDelete: 'cascade' }),
    /** Le nom par lequel le texte l'appelle (`![[nom]]`), unique dans sa publication. */
    nom: text('nom').notNull(),
    /** Le FileNode, dans le compte `lms`. */
    noeud: text('noeud').notNull(),
    type: text('type').notNull(),
    taille: bigint('taille', { mode: 'number' }).notNull(),
    /** Qui l'a déposé : son quota le porte. */
    deposePar: text('depose_par').notNull(),
    illustration: boolean('illustration').notNull().default(false),
    deposeLe: instant('depose_le')
      .notNull()
      .default(sql`now()`)
  },
  (table) => [index('lms_mur_fichiers_depose_par').on(table.deposePar)]
);
