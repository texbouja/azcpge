/**
 * **Le LMS en base** — la publication, à qui elle s'adresse, et la référence
 * de ses pièces. Les pièces elles-mêmes vivent dans le compte de ressource
 * `lms` de Stalwart (plan 0.20, § 8) ; leur nom se lit dans Files.
 *
 * Migration : `db/migrations/0047-le-socle-lms.sql`.
 */
import { sql } from 'drizzle-orm';
import { boolean, index, integer, jsonb, pgTable, primaryKey, text, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { heureMurale, instant } from './colonnes';
import { classes, matieres } from './personnes';
import { cohortes, cohortesNatures } from './cohortes';
import { formulaires } from './formulaires';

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
    /** La direction (et l'administrateur) la lit ; l'auteur seul la ferme (0.20.7). */
    directionAccede: boolean('direction_accede').notNull().default(true),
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
    partageArchiveLe: instant('partage_archive_le'),
    /** Le compte où vit le dossier (0.42, lot 10.3 ; migration 0178) : nul, le compte `lms`. */
    compte: text('compte'),
    /**
     * **Le quiz qu'elle porte** (0.68.4, migration 0191) : catégorie *Quiz*,
     * tiré du fichier `.quiz.json` lié ; les copies des élèves s'y rangent.
     */
    formulaireId: text('formulaire_id')
      .unique()
      .references((): AnyPgColumn => formulaires.id),
    /** Le fichier `.quiz.json` du quiz, son nœud dans le Contenu de l'auteur : la référence (0.68.4). */
    quizDocument: text('quiz_document'),
    /** Les entrées que le LMS a posées en dernier sur le dossier (0.42, lot 8) : les autres sont à l'auteur. */
    partagePose: jsonb('partage_pose').$type<Record<string, { mayRead: boolean; mayAddChildren: boolean; mayRename: boolean; mayDelete: boolean; mayModifyContent: boolean; mayShare: boolean }>>()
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
 * **Les conversions bureautiques** (0.50.2) : une pièce Word, PowerPoint,
 * Excel ou OpenDocument, convertie en PDF par OnlyOffice. `sourceBlob` : le
 * fichier converti — l'original changé, la conversion se refait.
 */
export const lmsConversions = pgTable('lms_conversions', {
  pieceId: text('piece_id')
    .primaryKey()
    .references(() => lmsPieces.id, { onDelete: 'cascade' }),
  sourceBlob: text('source_blob').notNull(),
  pdfPiece: text('pdf_piece').references(() => lmsPieces.id, { onDelete: 'set null' }),
  essais: integer('essais').notNull().default(0),
  echec: text('echec'),
  convertieLe: instant('convertie_le'),
  tenteeLe: instant('tentee_le').notNull().defaultNow()
});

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

/**
 * **La corbeille des publications** (0.42, lot 8 ; migration 0175) : ce
 * qu'une publication supprimée était en base, table par table, trente jours.
 */
export const lmsCorbeille = pgTable(
  'lms_corbeille',
  {
    publicationId: text('publication_id').primaryKey(),
    auteur: text('auteur').notNull(),
    espace: text('espace'),
    titre: text('titre').notNull(),
    dossier: text('dossier'),
    supprimeeLe: instant('supprimee_le').notNull().defaultNow(),
    contenu: jsonb('contenu').$type<Record<string, unknown[]>>().notNull()
  },
  (table) => [index('lms_corbeille_auteur').on(table.auteur, table.supprimeeLe)]
);

/**
 * **Les groupes qui voient un compte** (0.42, lot 10.2 ; migration 0177) :
 * chaque couple compte / groupe dont le socle a réécrit l'appartenance des
 * membres, pour que le compte entre dans leur session.
 */
export const lmsGroupesVus = pgTable(
  'lms_groupes_vus',
  {
    compte: text('compte').notNull(),
    groupe: text('groupe').notNull(),
    vuLe: instant('vu_le').notNull().defaultNow()
  },
  (table) => [primaryKey({ columns: [table.compte, table.groupe] })]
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

/**
 * **Les sujets proposés** (0.64.1, migration 0147) — un professeur propose,
 * sisadmin@ publie ou renvoie. Les fichiers restent dans les Files de
 * l'auteur jusqu'à la décision : la proposition les désigne.
 */
export const lmsSujetsProposes = pgTable(
  'lms_sujets_proposes',
  {
    id: text('id').primaryKey(),
    auteur: text('auteur').notNull(),
    /** Le dossier de la matière sous la racine : `Mathématiques`. */
    matiere: text('matiere').notNull(),
    concours: text('concours').notNull(),
    filiere: text('filiere'),
    session: integer('session').notNull(),
    epreuve: text('epreuve').notNull(),
    titre: text('titre'),
    resume: text('resume').notNull(),
    chapitres: jsonb('chapitres').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    /** Le FileNode du `.md` *Sur site*, dans les Files de l'auteur ; nul : des PDF seuls. */
    document: text('document'),
    pdfs: jsonb('pdfs').$type<Array<{ noeud: string; nom: string }>>().notNull().default(sql`'[]'::jsonb`),
    etat: text('etat').notNull().default('en_attente'),
    motif: text('motif'),
    proposeLe: instant('propose_le').notNull().defaultNow(),
    decideLe: instant('decide_le'),
    decidePar: text('decide_par')
  },
  (table) => [index('lms_sujets_proposes_etat').on(table.etat, table.proposeLe), index('lms_sujets_proposes_auteur').on(table.auteur, table.proposeLe)]
);

/**
 * **Les cours ouverts aux quiz** (0.68.2, migration 0190) — par le professeur,
 * dans *Paramètres › LMS* : un cours n'est pas une ligne en base (il naît des
 * enseignements), son ouverture en est une. Sans elle, le cours n'a pas de
 * rubrique dans la section *Quiz*, et le serveur refuse d'y écrire un quiz.
 */
export const lmsQuizCours = pgTable(
  'lms_quiz_cours',
  {
    annee: text('annee').notNull(),
    classeId: text('classe_id').notNull(),
    matiereId: text('matiere_id').notNull(),
    ouvertPar: text('ouvert_par').notNull(),
    ouvertLe: instant('ouvert_le').notNull().default(sql`now()`)
  },
  (t) => [primaryKey({ columns: [t.annee, t.classeId, t.matiereId] })]
);
