/**
 * **Le blog** (chantier 0.36) — l'article, et l'index de ses étiquettes.
 *
 * Le texte est ce que l'auteur a écrit ; les étiquettes s'en tirent à chaque
 * enregistrement (l'en-tête `tags`, les `#étiquettes`) et ne servent qu'à
 * chercher. `publieLe` nul : un brouillon.
 *
 * Migration : `db/migrations/0131-le-blog.sql` ; la rubrique, `0135` (0.63).
 */
import { sql } from 'drizzle-orm';
import { index, integer, jsonb, pgTable, primaryKey, text } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';

/** Ce que l'auteur a sous les yeux dans la fenêtre d'édition, enregistré tel quel, incomplet compris. */
export interface EditionDArticle {
  titre: string;
  resume: string;
  pages: Array<{ chemin: string; texte: string }>;
  filieres?: string[];
  annees?: number[];
  /** Le document de Contenu d'où les pages viennent d'être prises. */
  source?: string | null;
  /** L'instant de l'enregistrement, en ISO. */
  enregistreeLe: string;
}

export const lmsArticles = pgTable(
  'lms_articles',
  {
    id: text('id').primaryKey(),
    /** L'adresse du centre de l'auteur. */
    auteur: text('auteur').notNull(),
    /** `article` ou `tutoriel` (0.63) : l'écran du blog qui le montre. */
    rubrique: text('rubrique').notNull().default('article'),
    titre: text('titre').notNull(),
    /** Exigé de l'auteur, texte simple, 300 caractères au plus. */
    resume: text('resume').notNull(),
    /**
     * Tel qu'écrit à son dernier enregistrement, pages d'un projet comprises :
     * ce que la recherche et le temps de lecture lisent. La copie fait foi.
     */
    texte: text('texte').notNull(),
    /**
     * Le FileNode du document lié (0.32.15, migration 0162) : la racine d'un
     * projet, ou un document seul, dans le Contenu de l'auteur — lu vivant.
     * Vide : le texte ci-dessus.
     */
    document: text('document'),
    /**
     * Le FileNode du document principal de sa copie (0.36.2, migration 0163),
     * dans le compte `lms`, sous `Articles/` ou `Tutoriels/` : la copie fait
     * foi. Son dossier porte les pages d'un projet et les images. Vide : pas
     * encore repris, il se lit comme avant.
     */
    copie: text('copie'),
    creeLe: instant('cree_le')
      .notNull()
      .default(sql`now()`),
    publieLe: instant('publie_le'),
    modifieLe: instant('modifie_le'),
    epingleLe: instant('epingle_le'),
    epinglePar: text('epingle_par'),
    retireLe: instant('retire_le'),
    /** Les filières visées — `MP`, `ECS` ; vide : toutes. Avec `annees`, le public de l'article. */
    filieres: text('filieres').array().notNull().default(sql`'{}'`),
    /** Les années du cycle visées — 1, 2 ; vide : toutes. */
    annees: integer('annees').array().notNull().default(sql`'{}'`),
    /**
     * **La version en édition** (0.36.3, migration 0172) : ce que l'auteur
     * écrit, enregistré de lui-même, à part de la version publiée ;
     * « Publier » la recopie, puis la vide. Les lecteurs ne la lisent jamais.
     */
    edition: jsonb('edition').$type<EditionDArticle>()
  },
  (table) => [index('lms_articles_auteur').on(table.auteur)]
);

export const lmsArticlesEtiquettes = pgTable(
  'lms_articles_etiquettes',
  {
    articleId: text('article_id')
      .notNull()
      .references(() => lmsArticles.id, { onDelete: 'cascade' }),
    /** Sans casse ni accents : ce qui se compare. */
    cle: text('cle').notNull(),
    /** Telle que sa première occurrence l'écrit : ce qui s'affiche. */
    libelle: text('libelle').notNull()
  },
  (table) => [primaryKey({ columns: [table.articleId, table.cle] }), index('lms_articles_etiquettes_cle').on(table.cle)]
);
