/**
 * **Les colles** (chantier 0.22).
 *
 * La grille de notation d'abord (lot 2) : ce que la direction décide pour
 * l'année, matière par matière. Le colloscope, ses exceptions et les
 * évaluations suivent, lot par lot.
 */
import { bigint, boolean, customType, date, index, integer, jsonb, numeric, pgTable, primaryKey, text, unique } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';
import { classes, matieres, personnes } from './personnes';
import { periodes } from './temps';
import type { NotionDuCahier } from './cahier';

/**
 * **Une grille de colle** (0.22.12, migration 0161) — une matière peut en
 * avoir plusieurs, une par type de colle (Sadik, 31 oct.). Une seule est
 * la grille par défaut ; le nom est ce que la Direction a écrit, rien pour
 * la grille unique d'une matière.
 */
export const collesGrilles = pgTable(
  'colles_grilles',
  {
    id: text('id').primaryKey(),
    annee: text('annee').notNull(),
    matiereId: text('matiere_id')
      .notNull()
      .references(() => matieres.id),
    nom: text('nom'),
    parDefaut: boolean('par_defaut').notNull().default(false),
    creeLe: instant('cree_le').notNull().defaultNow(),
    /** Retirée (0.22.19, migration 0195) : hors des Paramètres et du choix ; les colles qu'elle a notées la gardent. */
    retireeLe: instant('retiree_le')
  },
  (table) => [index('colles_grilles_matiere').on(table.annee, table.matiereId)]
);

/**
 * **Une rubrique de la grille des colles** — « maîtrise du cours », sur 8.
 *
 * **La note d'une colle est la somme des rubriques** : aucune colonne de
 * total. L'identifiant d'une rubrique survit à ses corrections, parce que les
 * évaluations le référenceront.
 */
export const grilleColles = pgTable(
  'grille_colles',
  {
    id: text('id').primaryKey(),
    /** L'année scolaire — « 2026-2027 ». */
    annee: text('annee').notNull(),
    matiereId: text('matiere_id')
      .notNull()
      .references(() => matieres.id),
    /** Sa grille (0161) ; vide pour une rubrique écrite par le code d'avant. */
    grilleId: text('grille_id').references(() => collesGrilles.id),
    rang: integer('rang').notNull(),
    libelle: text('libelle').notNull(),
    maximum: numeric('maximum', { precision: 5, scale: 2 }).notNull()
  },
  (table) => [
    unique('grille_colles_unique_par_grille').on(table.grilleId, table.libelle),
    index('grille_colles_matiere').on(table.annee, table.matiereId, table.rang),
    index('grille_colles_grille').on(table.grilleId, table.rang)
  ]
);

/**
 * **La face d'un rattrapage de colle** — un événement `colle` de l'Agenda
 * (chantier 0.22, lot 4). La matière, les jours et la classe sont ceux de la
 * période ; ce qui lui est propre vit ici.
 */
export const collesRattrapages = pgTable('colles_rattrapages', {
  periodeId: text('periode_id')
    .primaryKey()
    .references(() => periodes.id, { onDelete: 'cascade' }),
  colleurId: text('colleur_id').references(() => personnes.id),
  salle: text('salle'),
  /** Vide tant que le rattrapage n'est pas publié. */
  publieLe: instant('publie_le'),
  publiePar: text('publie_par')
});

/**
 * **Le colloscope d'une classe, pour une année** (chantier 0.22, lot 3) — une
 * table sans dates. Les semaines se calculent de la fenêtre de l'Agenda.
 */
export const colloscopes = pgTable(
  'colloscopes',
  {
    id: text('id').primaryKey(),
    /** La classe d'un colloscope de colles ; vide pour celui des simulations, qui est d'un niveau (0.33). */
    classeId: text('classe_id').references(() => classes.id),
    /** Le niveau du colloscope des simulations (`MP`) ; vide pour les colles (0.33). */
    niveau: text('niveau'),
    annee: text('annee').notNull(),
    /** Le nombre de colonnes du cycle. */
    colonnes: integer('colonnes').notNull(),
    importeLe: instant('importe_le').notNull(),
    importePar: text('importe_par').notNull(),
    /** Dernière correction, import compris : comparée à `integreLe`. */
    modifieLe: instant('modifie_le'),
    /** Quand ses colles sont descendues dans l'emploi du temps. */
    integreLe: instant('integre_le'),
    /** Vide tant qu'il n'est pas publié ; une correction le vide. */
    publieLe: instant('publie_le'),
    publiePar: text('publie_par'),
    /** La série *Colle* sur laquelle la rotation tourne (0.14, lot 2). */
    serieId: text('serie_id'),
    /** `colle` | `simulation` — la simulation de l'oral, hors évaluation (0.14, lot 6). */
    nature: text('nature').notNull().default('colle'),
    /** Le premier jour du colloscope, qui court jusqu'à la veille du suivant ; vide : depuis le début de l'année (0.22.23, lot 3). */
    debutLe: date('debut_le')
  },
  (table) => [unique('colloscopes_unique').on(table.classeId, table.niveau, table.annee, table.nature, table.debutLe).nullsNotDistinct()]
);

/**
 * **Le programme des simulations** (0.33) : qui passe le créneau, cette
 * semaine-là — décidé semaine par semaine par le superstaff.
 */
export const simulationsSemaines = pgTable(
  'simulations_semaines',
  {
    creneauId: text('creneau_id').notNull(),
    /** Le lundi de la semaine. */
    semaine: date('semaine', { mode: 'string' }).notNull(),
    eleveId: text('eleve_id')
      .notNull()
      .references(() => personnes.id),
    decidePar: text('decide_par').notNull(),
    decideLe: instant('decide_le').notNull().defaultNow()
  },
  (table) => [primaryKey({ columns: [table.creneauId, table.semaine] })]
);

/** Une ligne du colloscope : elle porte la rotation, et ses créneaux la partagent. */
export const collesLignes = pgTable(
  'colles_lignes',
  {
    id: text('id').primaryKey(),
    colloscopeId: text('colloscope_id')
      .notNull()
      .references(() => colloscopes.id, { onDelete: 'cascade' }),
    rang: integer('rang').notNull()
  },
  (table) => [unique('colles_lignes_unique').on(table.colloscopeId, table.rang)]
);

/** Quel groupe passe, colonne par colonne — par son nom dans la classe. */
export const collesRotation = pgTable(
  'colles_rotation',
  {
    ligneId: text('ligne_id')
      .notNull()
      .references(() => collesLignes.id, { onDelete: 'cascade' }),
    colonne: integer('colonne').notNull(),
    /** La cohorte qui passe cette semaine du cycle ; son nom se lit chez elle (0.14). */
    cohorteId: text('cohorte_id').notNull()
  },
  (table) => [primaryKey({ columns: [table.ligneId, table.colonne] })]
);

/** Un créneau d'une ligne. Nul = `A DEF`, pas encore fixé. */
export const collesCreneaux = pgTable(
  'colles_creneaux',
  {
    id: text('id').primaryKey(),
    ligneId: text('ligne_id')
      .notNull()
      .references(() => collesLignes.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    matiereId: text('matiere_id')
      .notNull()
      .references(() => matieres.id),
    colleurId: text('colleur_id').references(() => personnes.id),
    /** 1 = lundi … 7 = dimanche. */
    jour: integer('jour'),
    /** Heure murale de début, `HH:MM` ; une colle dure une heure. */
    debut: text('debut'),
    salle: text('salle')
  },
  (table) => [unique('colles_creneaux_unique').on(table.ligneId, table.position), index('colles_creneaux_colleur').on(table.colleurId)]
);

/** Un colleur écrit en toutes lettres, confirmé une fois : le nom sans civilité, la personne. */
export const collesColleursNoms = pgTable('colles_colleurs_noms', {
  nomEcrit: text('nom_ecrit').primaryKey(),
  personneId: text('personne_id')
    .notNull()
    .references(() => personnes.id),
  retenuLe: instant('retenu_le').notNull(),
  retenuPar: text('retenu_par').notNull()
});

/**
 * **Les bornes des colles d'un niveau, pour une année** (0.22, lot 3.1) :
 * le premier jour de la première semaine, le dernier de la dernière. Les
 * périodes de colle s'en calculent ; publiées dans l'Agenda, elles font foi.
 */
export const colloscopesBornes = pgTable(
  'colloscopes_bornes',
  {
    annee: text('annee').notNull(),
    /** `classes.niveau` : MP, MPSI. */
    niveau: text('niveau').notNull(),
    debutLe: date('debut_le').notNull(),
    finLe: date('fin_le').notNull(),
    modifieLe: instant('modifie_le').notNull(),
    modifiePar: text('modifie_par').notNull()
  },
  (table) => [primaryKey({ columns: [table.annee, table.niveau] })]
);

/**
 * **La planche d'un élève** (0.22, lot 6, migrations 0071 à 0073) : une par
 * créneau, semaine (son lundi) et élève — les élèves d'une colle passent en
 * même temps dans la même salle, chacun sur son sujet. `source` porte ce que
 * le colleur a écrit, tel quel — le JSON de l'éditeur riche, ou le Markdown ;
 * ses fichiers vivent au dépôt de la séance (`colles_depots`, 0.22.9). Pas de clé vers
 * le créneau ni vers l'élève : un ré-import recrée le créneau, un départ
 * n'efface pas une planche.
 */
export const collesPlanches = pgTable(
  'colles_planches',
  {
    id: text('id').primaryKey(),
    creneauId: text('creneau_id').notNull(),
    semaine: date('semaine', { mode: 'string' }).notNull(),
    eleveId: text('eleve_id').notNull(),
    mode: text('mode').notNull(),
    source: text('source'),
    auteur: text('auteur').notNull(),
    creeLe: instant('cree_le').notNull().defaultNow(),
    modifieLe: instant('modifie_le')
  },
  (table) => [unique('colles_planches_unique').on(table.creneauId, table.semaine, table.eleveId)]
);

/**
 * **Le dépôt de la séance** (0.22.9, migration 0114) — les fichiers d'une
 * colle, communs à ses planches, qui les incluent par `![[nom]]`. Le fichier
 * vit dans le Drive du colleur ; le nom, unique dans la séance, ne se
 * renomme pas : une planche l'a écrit. Pas de clé vers le créneau, comme la
 * planche.
 */
export const collesDepots = pgTable(
  'colles_depots',
  {
    id: text('id').primaryKey(),
    creneauId: text('creneau_id').notNull(),
    semaine: date('semaine', { mode: 'string' }).notNull(),
    nom: text('nom').notNull(),
    noeud: text('noeud').notNull(),
    type: text('type').notNull(),
    taille: bigint('taille', { mode: 'number' }),
    auteur: text('auteur').notNull(),
    deposeLe: instant('depose_le').notNull().defaultNow()
  },
  (table) => [unique('colles_depots_unique').on(table.creneauId, table.semaine, table.nom)]
);

const octets = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });

/**
 * **Les extraits de colle** (0.22.13, lot 4) : une page de PDF qu'une
 * planche cite seule, recadrée sur son encre, gardée pour ne pas la
 * recomposer à chaque lecture. `blobId` : le fichier d'où elle sort.
 */
export const collesExtraits = pgTable(
  'colles_extraits',
  {
    depotId: text('depot_id')
      .notNull()
      .references(() => collesDepots.id, { onDelete: 'cascade' }),
    page: integer('page').notNull(),
    blobId: text('blob_id').notNull(),
    pdf: octets('pdf').notNull(),
    creeLe: instant('cree_le').notNull().defaultNow()
  },
  (table) => [primaryKey({ columns: [table.depotId, table.page] })]
);

/**
 * **La banque de planches** (chantier 0.30) — les fichiers d'un colleur,
 * un `.md` et ses images. Le texte est celui déposé, gelé : l'inclusion le
 * copie dans la planche de colle. Le Drive en garde une copie que le colleur
 * lit sans la changer.
 */
export const banqueFichiers = pgTable(
  'banque_fichiers',
  {
    id: text('id').primaryKey(),
    auteur: text('auteur').notNull(),
    nom: text('nom').notNull(),
    texte: text('texte').notNull(),
    noeud: text('noeud').notNull(),
    deposeLe: instant('depose_le').notNull().defaultNow()
  },
  (table) => [unique('banque_fichiers_unique').on(table.auteur, table.nom)]
);

export const banqueImages = pgTable(
  'banque_images',
  {
    fichierId: text('fichier_id')
      .notNull()
      .references(() => banqueFichiers.id, { onDelete: 'cascade' }),
    nom: text('nom').notNull(),
    blobId: text('blob_id').notNull(),
    noeud: text('noeud').notNull(),
    type: text('type').notNull(),
    taille: bigint('taille', { mode: 'number' })
  },
  (table) => [primaryKey({ columns: [table.fichierId, table.nom] })]
);

/**
 * **Le programme d'une colle** (0.22, lot 6, migration 0072) : commun au
 * groupe, écrit par le colleur. **Ne s'écrit plus depuis 0.28** : le
 * programme est celui de la semaine (`colles_programmes_semaine`) ; ses
 * lignes restent le repli des semaines qui n'en ont pas.
 */
export const collesProgrammes = pgTable(
  'colles_programmes',
  {
    creneauId: text('creneau_id').notNull(),
    semaine: date('semaine', { mode: 'string' }).notNull(),
    programme: text('programme').notNull(),
    auteur: text('auteur').notNull(),
    modifieLe: instant('modifie_le').notNull().defaultNow()
  },
  (table) => [primaryKey({ columns: [table.creneauId, table.semaine] })]
);

/**
 * **L'évaluation d'une colle** (0.22, lot 7, migration 0074) : une par
 * créneau, semaine et élève présent — une note par rubrique, et les
 * observations. L'absence est l'appel de la séance (lot 7.1), jamais ici. **La note de la colle est la somme des rubriques** : aucune
 * colonne ne la porte. Pas de clé vers le créneau ni vers l'élève, comme la
 * planche.
 */
export const collesEvaluations = pgTable(
  'colles_evaluations',
  {
    id: text('id').primaryKey(),
    creneauId: text('creneau_id').notNull(),
    semaine: date('semaine', { mode: 'string' }).notNull(),
    eleveId: text('eleve_id').notNull(),
    observations: text('observations'),
    auteur: text('auteur').notNull(),
    creeLe: instant('cree_le').notNull().defaultNow(),
    modifieLe: instant('modifie_le'),
    /** Le rapport parti vers l'élève (lot 8, 0075) ; modifiée après, l'évaluation se renvoie. */
    rapportEnvoyeLe: instant('rapport_envoye_le')
  },
  (table) => [unique('colles_evaluations_unique').on(table.creneauId, table.semaine, table.eleveId), index('colles_evaluations_eleve').on(table.eleveId, table.semaine)]
);

/** Une note de rubrique, dans une évaluation — la rubrique par son identifiant. */
export const collesEvaluationsNotes = pgTable(
  'colles_evaluations_notes',
  {
    evaluationId: text('evaluation_id')
      .notNull()
      .references(() => collesEvaluations.id, { onDelete: 'cascade' }),
    rubriqueId: text('rubrique_id')
      .notNull()
      .references(() => grilleColles.id),
    note: numeric('note', { precision: 5, scale: 2 }).notNull()
  },
  (table) => [primaryKey({ columns: [table.evaluationId, table.rubriqueId] })]
);

/**
 * **La grille d'une colle** (0.22.12, migration 0161) — choisie par son
 * colleur, posée à la première fiche : toutes les fiches de la colle notent
 * avec elle. Pas de clé vers le créneau, comme l'évaluation.
 */
export const collesGrillesChoisies = pgTable(
  'colles_grilles_choisies',
  {
    creneauId: text('creneau_id').notNull(),
    semaine: date('semaine', { mode: 'string' }).notNull(),
    grilleId: text('grille_id')
      .notNull()
      .references(() => collesGrilles.id)
  },
  (table) => [primaryKey({ columns: [table.creneauId, table.semaine] })]
);

/** **La clôture de l'évaluation d'une colle** (0.22, lot 7.1, migration 0079), par son colleur. */
export const collesClotures = pgTable(
  'colles_clotures',
  {
    creneauId: text('creneau_id').notNull(),
    semaine: date('semaine', { mode: 'string' }).notNull(),
    closeLe: instant('close_le').notNull().defaultNow(),
    closePar: text('close_par').notNull()
  },
  (table) => [primaryKey({ columns: [table.creneauId, table.semaine] })]
);

/**
 * **Le programme de colle d'une semaine** (0.28, migration 0094) — posé par
 * le professeur de la matière dans la classe, pour toutes les colles de la
 * matière cette semaine-là. Les notions dans la forme du cahier (un titre, ou
 * des entrées du corpus) ; le détail, facultatif, tel qu'écrit.
 */
export const collesProgrammesSemaine = pgTable(
  'colles_programmes_semaine',
  {
    classeId: text('classe_id')
      .notNull()
      .references(() => classes.id),
    matiereId: text('matiere_id')
      .notNull()
      .references(() => matieres.id),
    /** Le lundi de la semaine où il s'applique, mural. */
    semaine: date('semaine', { mode: 'string' }).notNull(),
    notions: jsonb('notions').$type<NotionDuCahier[]>().notNull(),
    /** `riche` (le JSON de l'éditeur) ou `markdown`. */
    mode: text('mode').notNull(),
    details: text('details').notNull().default(''),
    auteur: text('auteur').notNull(),
    publieLe: instant('publie_le').notNull().defaultNow(),
    modifieLe: instant('modifie_le')
  },
  (table) => [primaryKey({ columns: [table.classeId, table.matiereId, table.semaine] })]
);

/** Le rappel du programme, le vendredi soir : une fois par semaine et par cours (0.28, lot 6). */
export const collesProgrammesRappels = pgTable(
  'colles_programmes_rappels',
  {
    classeId: text('classe_id').notNull(),
    matiereId: text('matiere_id').notNull(),
    semaine: date('semaine', { mode: 'string' }).notNull(),
    envoyeLe: instant('envoye_le').notNull().defaultNow()
  },
  (table) => [primaryKey({ columns: [table.classeId, table.matiereId, table.semaine] })]
);

/**
 * **La publication des rapports d'une colle** (0.22.2, lot 2, migration
 * 0098) : le geste du colleur, une fois par colle. Publié, le rapport se lit
 * à l'écran de l'élève ; l'énoncé, seulement si la case le dit — ou quand le
 * rapport est complet (`colles_evaluations.rapport_envoye_le`).
 */
export const collesPublications = pgTable(
  'colles_publications',
  {
    creneauId: text('creneau_id').notNull(),
    semaine: date('semaine', { mode: 'string' }).notNull(),
    publieLe: instant('publie_le').notNull().defaultNow(),
    publiePar: text('publie_par').notNull(),
    enonceALEcran: boolean('enonce_a_l_ecran').notNull().default(false)
  },
  (table) => [primaryKey({ columns: [table.creneauId, table.semaine] })]
);

/**
 * **Une colle reprogrammée pour une semaine** (0.03.3, lot C3, migration
 * 0144) : jour, heure, salle, colleur de cette semaine-là, ou `annulee`.
 * Elle garde son créneau et sa semaine ; le colloscope reste ce qu'il est.
 */
export const collesReprogrammations = pgTable(
  'colles_reprogrammations',
  {
    creneauId: text('creneau_id').notNull(),
    /** Le lundi de la semaine. */
    semaine: date('semaine', { mode: 'string' }).notNull(),
    annulee: boolean('annulee').notNull().default(false),
    /** 1 = lundi … 7 = dimanche. */
    jour: integer('jour'),
    /** Heure murale de début, `HH:MM`. */
    debut: text('debut'),
    salle: text('salle'),
    colleurId: text('colleur_id').references(() => personnes.id),
    modifieLe: instant('modifie_le').notNull().defaultNow(),
    modifiePar: text('modifie_par').notNull()
  },
  (table) => [primaryKey({ columns: [table.creneauId, table.semaine] })]
);

/**
 * **L'issue d'une colle à rattraper** (0.22.24, migration 0212) — tombée un
 * jour de vacances ou sous une période de l'Agenda : `rattrapee` ou
 * `abandonnee`. Sans ligne, elle reste à rattraper.
 */
export const collesIssues = pgTable(
  'colles_issues',
  {
    creneauId: text('creneau_id').notNull(),
    /** Le lundi de la semaine. */
    semaine: date('semaine', { mode: 'string' }).notNull(),
    issue: text('issue').$type<IssueDeColle>().notNull(),
    par: text('par').notNull(),
    le: instant('le').notNull().defaultNow()
  },
  (table) => [primaryKey({ columns: [table.creneauId, table.semaine] })]
);

export type IssueDeColle = 'rattrapee' | 'abandonnee';

/**
 * **La voie du colleur** (0.22.2, lot 3, migration 0099) : comment ses
 * rapports se publient. Sans ligne, `fin_de_semaine` (`lib/lms/voie.ts`).
 */
export const collesVoies = pgTable('colles_voies', {
  personneId: text('personne_id').primaryKey(),
  voie: text('voie').notNull(),
  /** Joindre les énoncés aux rapports (migration 0182) : faux, ils ne partent jamais. */
  enonces: boolean('enonces').notNull().default(true),
  modifieLe: instant('modifie_le').notNull().defaultNow()
});

/** Le rappel du samedi, une fois par colleur et par semaine (0.22.2, lot 5, migration 0100). */
export const collesRapportsRappels = pgTable(
  'colles_rapports_rappels',
  {
    personneId: text('personne_id').notNull(),
    semaine: date('semaine', { mode: 'string' }).notNull(),
    envoyeLe: instant('envoye_le').notNull().defaultNow()
  },
  (table) => [primaryKey({ columns: [table.personneId, table.semaine] })]
);
