/**
 * **Le LMS en base** — la publication, à qui elle s'adresse, et la référence
 * de ses pièces. Les pièces elles-mêmes vivent dans le compte de ressource
 * `lms` de Stalwart (plan 0.20, § 8) ; leur nom se lit dans Files.
 *
 * Migration : `db/migrations/0047-le-socle-lms.sql`.
 */
import { sql } from 'drizzle-orm';
import { boolean, index, integer, pgTable, primaryKey, text, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { heureMurale, instant } from './colonnes';
import { classes, matieres } from './personnes';
import { cohortes, cohortesNatures } from './cohortes';

export const lmsCategories = pgTable('lms_categories', {
  id: text('id').primaryKey(),
  nom: text('nom').notNull(),
  /** Le nom court, dans le disque du menu et du fil : `Crs`, `Exo`. */
  abrege: text('abrege'),
  /** Une clé de la palette des étiquettes de Mail (`KEYWORD_PALETTE`). */
  couleur: text('couleur'),
  rang: integer('rang').notNull(),
  /**
   * La nature d'activité dont c'est la catégorie (0.20.3) : une publication
   * d'activité prend la catégorie de sa nature. Nulle : une catégorie de
   * *Mes cours*, figée.
   */
  nature: text('nature')
    .unique()
    .references(() => cohortesNatures.id, { onDelete: 'cascade' })
});

export const lmsPublications = pgTable(
  'lms_publications',
  {
    id: text('id').primaryKey(),
    /** L'adresse du centre de l'auteur. */
    auteur: text('auteur').notNull(),
    annee: text('annee').notNull(),
    matiereId: text('matiere_id')
      .notNull()
      .references(() => matieres.id),
    categorieId: text('categorie_id')
      .notNull()
      .references(() => lmsCategories.id),
    titre: text('titre').notNull(),
    /** Ce que l'auteur a écrit, en texte brut. */
    description: text('description'),
    /** `null` : le dossier du professeur ; sinon l'espace commun. */
    espace: text('espace'),
    /** Le FileNode du dossier de la publication, dans le compte `lms`. */
    dossier: text('dossier'),
    programmeePour: heureMurale('programmee_pour'),
    /** Un courrier part aux élèves visés quand elle devient visible. */
    prevenir: boolean('prevenir').notNull().default(false),
    /** Vide tant que la publication n'est pas visible. */
    publieeLe: instant('publiee_le'),
    /** Ce qui a empêché le minuteur de la publier. */
    echec: text('echec'),
    creeeLe: instant('creee_le')
      .notNull()
      .default(sql`now()`),
    modifieeLe: instant('modifiee_le'),
    retireeLe: instant('retiree_le'),
    /** Le partage rabattu en lecture, l'activité visée étant archivée (0070). */
    partageArchiveLe: instant('partage_archive_le')
  },
  (table) => [
    index('lms_publications_auteur').on(table.auteur, table.annee),
    index('lms_publications_matiere').on(table.matiereId, table.annee)
  ]
);

export const lmsPublicationsClasses = pgTable(
  'lms_publications_classes',
  {
    publicationId: text('publication_id')
      .notNull()
      .references(() => lmsPublications.id, { onDelete: 'cascade' }),
    classeId: text('classe_id')
      .notNull()
      .references(() => classes.id)
  },
  (table) => [primaryKey({ columns: [table.publicationId, table.classeId] })]
);

/** Les cohortes visées d'une publication (0.20.1, lot 3) — à côté de ses classes. */
export const lmsPublicationsCohortes = pgTable(
  'lms_publications_cohortes',
  {
    publicationId: text('publication_id')
      .notNull()
      .references(() => lmsPublications.id, { onDelete: 'cascade' }),
    cohorteId: text('cohorte_id')
      .notNull()
      .references(() => cohortes.id, { onDelete: 'restrict' })
  },
  (table) => [primaryKey({ columns: [table.publicationId, table.cohorteId] }), index('lms_publications_cohortes_cohorte').on(table.cohorteId)]
);

export const lmsPieces = pgTable(
  'lms_pieces',
  {
    id: text('id').primaryKey(),
    publicationId: text('publication_id')
      .notNull()
      .references(() => lmsPublications.id, { onDelete: 'cascade' }),
    /** Le FileNode de la pièce dans le compte `lms`. */
    noeud: text('noeud').notNull(),
    rang: integer('rang').notNull().default(0),
    programmeePour: heureMurale('programmee_pour'),
    publieeLe: instant('publiee_le'),
    /**
     * La pièce qu'accompagne celle-ci (0.32.4) : les images et le PDF d'un
     * document joint depuis Contenu, publiés et retirés avec lui. Nul : une
     * pièce ordinaire.
     */
    rattacheeA: text('rattachee_a').references((): AnyPgColumn => lmsPieces.id, { onDelete: 'cascade' })
  },
  (table) => [index('lms_pieces_publication').on(table.publicationId, table.rang), index('lms_pieces_rattachee_a').on(table.rattacheeA)]
);

/**
 * **Les documents publiés** (0.32.5) — un document de Contenu lié à une
 * publication, sans copie : les élèves lisent ce qui est enregistré, rendu à
 * la volée. Le document vit dans les Files de l'auteur de la publication.
 */
export const lmsDocumentsPublies = pgTable(
  'lms_documents_publies',
  {
    id: text('id').primaryKey(),
    publicationId: text('publication_id')
      .notNull()
      .references(() => lmsPublications.id, { onDelete: 'cascade' }),
    /** Le FileNode du document, dans `Contenu/` des Files de l'auteur. */
    document: text('document').notNull(),
    rang: integer('rang').notNull().default(0)
  },
  (table) => [index('lms_documents_publies_publication').on(table.publicationId, table.rang)]
);

export const lmsDroits = pgTable(
  'lms_droits',
  {
    publicationId: text('publication_id')
      .notNull()
      .references(() => lmsPublications.id, { onDelete: 'cascade' }),
    adresse: text('adresse').notNull(),
    /** `lecture` | `ecriture`. */
    acces: text('acces').notNull()
  },
  (table) => [primaryKey({ columns: [table.publicationId, table.adresse] })]
);

/** La dernière visite d'un élève à un cours — pour lui seul. */
export const lmsVisites = pgTable(
  'lms_visites',
  {
    adresse: text('adresse').notNull(),
    classeId: text('classe_id')
      .notNull()
      .references(() => classes.id),
    matiereId: text('matiere_id')
      .notNull()
      .references(() => matieres.id),
    vueLe: instant('vue_le').notNull()
  },
  (table) => [primaryKey({ columns: [table.adresse, table.classeId, table.matiereId] })]
);

/** Les dossiers racines du compte `lms` : `professeur:<adresse>`, `espace:<groupe>`. */
export const lmsDossiers = pgTable('lms_dossiers', {
  cle: text('cle').primaryKey(),
  noeud: text('noeud').notNull(),
  /** L'empreinte du texte du dépôt qui a posé ce fichier (0.61) ; nulle pour un dossier. */
  empreinte: text('empreinte'),
  poseLe: instant('pose_le')
    .notNull()
    .default(sql`now()`)
});

/** La clé déléguée par un auteur au minuteur, chiffrée — une par auteur. */
export const lmsCles = pgTable('lms_cles', {
  auteur: text('auteur').primaryKey(),
  cleId: text('cle_id').notNull(),
  chiffre: text('chiffre').notNull(),
  expireLe: instant('expire_le').notNull()
});
