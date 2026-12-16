/**
 * Les personnes, les classes, et ce qui les relie une année durant.
 *
 * **La personne est durable, l'inscription est annuelle.** Le compte suit
 * l'élève d'un bout à l'autre de son passage ; c'est l'inscription qui porte la
 * classe et l'année. Changer de classe crée une inscription, ne modifie pas une
 * personne — et c'est ce qui fait que les anciens ne coûtent rien.
 */
import { sql } from 'drizzle-orm';
import { boolean, date, index, integer, pgTable, primaryKey, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';

/**
 * Une personne, et **ses deux adresses, dont une seule est l'identité**.
 *
 * `email` porte l'adresse du centre — `nom.prenom@mpstar.ma` — et c'est elle
 * qui dit qui l'on est : la liaison avec le compte Stalwart se fait par elle,
 * constatée (`x:Account/query` par `name`), jamais en recopiant un identifiant.
 *
 * `mailSecondaire` est l'adresse que la personne a fournie. **Ce n'est pas une
 * identité, c'est un canal** — celui par lequel part l'invitation, et qui ne
 * sert plus une fois la personne entrée.
 *
 * Une personne **sans** adresse secondaire existe — un professeur peut n'en
 * fournir aucune. Elle ne peut pas être invitée, et c'est une exception à
 * consigner, pas un défaut à corriger : d'où une colonne qui admet le vide.
 */
export const personnes = pgTable(
  'personnes',
  {
    id: text('id').primaryKey(),
    /** L'adresse du centre. L'identité, et la clé de liaison. */
    email: text('email').notNull(),
    /** Le canal d'invitation, et rien d'autre. Peut manquer. */
    mailSecondaire: text('mail_secondaire'),
    /**
     * **Le code d'inscription du centre** — il reconnaît la personne d'un
     * fichier à l'autre, là où l'adresse ne sert qu'à se connecter. Unique
     * quand il est là (index partiel, migration 0050).
     */
    codeInscription: text('code_inscription'),
    prenom: text('prenom').notNull(),
    nom: text('nom').notNull(),
    /** `candidat` | `eleve` | `ancien` | `enseignant` | `administration`. */
    statut: text('statut').notNull().default('candidat'),
    /**
     * **L'état d'invitation est une colonne, pas une déduction.** Sans elle,
     * dans trois mois, personne ne distingue « pas encore invitée » de
     * « invitation perdue ».
     */
    etatInvitation: text('etat_invitation').notNull().default('jamaisInvitee'),
    inviteeLe: instant('invitee_le'),
    /** La cause du dernier refus d'invitation (0.18, migration 0111) ; vide une fois l'invitation partie. */
    invitationRefus: text('invitation_refus'),
    entreeLe: instant('entree_le'),
    creeLe: instant('cree_le')
      .notNull()
      .default(sql`now()`),
    /**
     * **L'établissement d'inscription** (0.97) — Al Zahrawi ou Abulcasis,
     * deux institutions dans les mêmes locaux. Il ne suit pas la classe : un
     * élève inscrit à Abulcasis peut suivre la MP* sans cesser d'en être.
     * Nul : non déclaré.
     */
    etablissementId: text('etablissement_id').references(() => etablissements.id)
  },
  (table) => [
    uniqueIndex('personnes_email').on(table.email),
    index('personnes_statut').on(table.statut)
  ]
);

/** **Les établissements** du centre (0.97) : le nom officiel, tel qu'une lettre le signe. */
export const etablissements = pgTable('etablissements', {
  id: text('id').primaryKey(),
  nom: text('nom').notNull()
});

export const classes = pgTable(
  'classes',
  {
    id: text('id').primaryKey(),
    /** `MPSI 1`, `MP*` — tel que le centre le nomme. */
    nom: text('nom').notNull(),
    /** Un **niveau**, pas une filière : la liste vit dans la configuration du centre. */
    niveau: text('niveau').notNull(),
    anneeDeCycle: integer('annee_de_cycle').notNull(),
    annee: text('annee').notNull(),
    /**
     * **La partie locale du groupe Stalwart de la classe** — `mpsi1`, `mps`.
     * C'est là que vit son calendrier, et là que ses élèves le lisent.
     *
     * Elle est écrite plutôt que devinée : `MP*` se nomme `mps` dans
     * l'annuaire, parce qu'un astérisque n'entre pas dans une adresse. Une
     * normalisation aurait servi huit classes sur neuf et laissé la neuvième
     * sans calendrier, en silence.
     */
    adresseGroupe: text('adresse_groupe')
  },
  (table) => [uniqueIndex('classes_annee_nom').on(table.annee, table.nom)]
);

/**
 * Une inscription : une personne, une année, une classe.
 *
 * `rangConcours` ne vaut qu'en deuxième année — `3/2`, `5/2`, `7/2`. Et **jamais
 * *redoublement*** : le mot nomme un échec là où il s'agit le plus souvent d'un
 * choix de présentation. Il n'est ni dans cette colonne, ni dans son nom.
 */
export const inscriptions = pgTable(
  'inscriptions',
  {
    id: text('id').primaryKey(),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id),
    classeId: text('classe_id')
      .notNull()
      .references(() => classes.id),
    annee: text('annee').notNull(),
    anneeDeCycle: integer('annee_de_cycle').notNull(),
    /**
     * **Le statut de cursus** — `3/2` | `5/2` | `7/2`, et rien d'autre.
     *
     * Il qualifie la **deuxième** année : première fois, deuxième, troisième.
     * `1/2` ne s'écrit jamais ici — il se déduit de l'année de cycle de la
     * classe, et on ne double pas la première année en CPGE. Voir
     * `lib/sis/cursus.ts`.
     *
     * Ce n'est pas un rang : celui du concours d'accès appartient à la
     * personne, et vit dans les champs du centre.
     */
    statutEleve: text('statut')
    // Les groupes de TP et de colle ne sont plus des données de l'inscription :
    // ce sont des cohortes (chantier 0.14), lues par la vue `groupes_de_serie`.
  },
  (table) => [
    uniqueIndex('inscriptions_personne_annee').on(table.personneId, table.annee),
    index('inscriptions_classe').on(table.classeId, table.annee)
  ]
);

/**
 * Ce qu'un professeur a en charge : une classe, une matière, une année.
 *
 * **C'est cette table qui donne sa portée à un `tutor`**, et c'est pourquoi elle
 * ne peut pas venir de l'annuaire. Stalwart sait qu'une personne est `tutor`, il
 * ignore qu'elle enseigne les mathématiques en MP2 — et une portée qui vivrait
 * dans un jeton serait une portée que le SIS ne peut plus corriger.
 */
/**
 * **Les matières du centre — une liste, pas du texte libre.**
 *
 * Elle était ouverte tant que personne ne la saisissait : la reprise l'avait
 * remplie d'un coup depuis l'ancien outil. Dès qu'un écran la propose, un
 * vocabulaire ouvert dérive — « Maths » et « Mathématiques » deviennent deux
 * matières, et l'emploi du temps les traite comme deux.
 *
 * **Extensible par le centre** : ouvrir une matière ne demande pas de
 * déploiement, comme pour les champs du métier.
 */
export const matieres = pgTable(
  'matieres',
  {
    id: text('id').primaryKey(),
    nom: text('nom').notNull(),
    /**
     * Le nom court — « Culture arabe et traduction » ne loge pas dans une case
     * d'emploi du temps. Deux sont attestés par l'ancien dépôt (`HGG`, `SI`) ;
     * les autres sont proposés et se corrigent par un `UPDATE`.
     */
    nomCourt: text('nom_court').notNull(),
    /** L'ordre d'affichage : l'alphabet n'est l'ordre de personne. */
    rang: integer('rang').notNull().default(0),
    /**
     * **La clé des groupes du LMS** (0.02.11) : le nom court tel qu'il était
     * quand la matière a pris son premier nom. Les groupes Stalwart
     * (`maths-mpsi`), les espaces communs et leurs dossiers en dérivent ; elle
     * ne change plus quand la matière se renomme. Vide : le nom court en tient
     * lieu — lire par `cleDeLaMatiere`.
     */
    cle: text('cle'),
    /** **Elle encadre le TIPE** (0.90) : ses professeurs en sont les encadrants par défaut. */
    tipe: boolean('tipe').notNull().default(false),
    creeLe: instant('cree_le')
      .notNull()
      .default(sql`now()`)
  },
  (table) => [uniqueIndex('matieres_nom').on(table.nom)]
);

export const affectations = pgTable(
  'affectations',
  {
    id: text('id').primaryKey(),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id),
    classeId: text('classe_id')
      .notNull()
      .references(() => classes.id),
    /**
     * **L'ancienne forme, en texte libre.** Conservée le temps d'un passage :
     * la retirer est destructeur et se fait à part (migration 0006). Le code
     * écrit `matiereId` et ne lit plus celle-ci.
     */
    matiere: text('matiere').notNull(),
    /** La matière, prise dans la liste du centre. */
    matiereId: text('matiere_id').references(() => matieres.id),
    annee: text('annee').notNull(),
    /**
     * **Le jour de prise de charge** — la rentrée pour qui était déjà là, le
     * jour du transfert pour qui reprend en cours d'année.
     *
     * Une date murale, jamais un instant : c'est un jour de calendrier, pas
     * un moment. Sans elle, la clause ci-dessous n'aurait aucune frontière à
     * tracer, puisque tout serait déjà ouvert.
     *
     * Il n'y a pas besoin de garder celle du sortant : la trace de son
     * retrait en dit assez.
     */
    depuis: date('depuis').notNull(),
    /**
     * **La clause de la règle 23**, et elle ne s'ouvre pas toute seule : la
     * direction la donne, au moment où elle pose l'affectation.
     *
     * Qui reprend une classe en cours d'année doit pouvoir lire les notes qui
     * précèdent son arrivée — sans elles, il tient une appréciation de
     * trimestre sur un tiers des faits, et il devra pourtant la signer.
     *
     * C'est elle qui fait naître le lien `enseigne_anterieur` de
     * `rbac_liens`.
     */
    notesAnterieures: boolean('notes_anterieures').notNull().default(false)
  },
  (table) => [
    uniqueIndex('affectations_unique').on(
      table.personneId,
      table.classeId,
      table.matiere,
      table.annee
    ),
    index('affectations_personne').on(table.personneId, table.annee),
    /**
     * **Un professeur par matière et par classe** — règle du métier arbitrée
     * le 19 sept. C'est elle qui rend le professeur d'une séance déductible de
     * sa classe et de sa matière, et qui permet à un emploi du temps de ne
     * citer que la matière. Une règle qui porte une déduction et que la base
     * ne tient pas se brise en silence, et la déduction se met alors à
     * désigner quelqu'un au hasard.
     *
     * Le partage d'une matière entre deux professeurs, s'il arrive, se dira
     * par des **sous-matières** (`maths-cours`, `maths-td`) — la liste des
     * matières est extensible sans déploiement.
     */
    uniqueIndex('affectations_un_professeur').on(table.classeId, table.matiereId, table.annee)
  ]
);

/**
 * **Une dispense** (chantier 0.04.12, migration 0196) — un élève dispensé
 * d'une matière pour l'année : l'élève étranger, des épreuves de CAT. Ses
 * devoirs de la matière ne l'attendent pas ; sa moyenne générale se calcule
 * sans la matière.
 */
export const dispenses = pgTable(
  'dispenses',
  {
    annee: text('annee').notNull(),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id, { onDelete: 'cascade' }),
    matiereId: text('matiere_id')
      .notNull()
      .references(() => matieres.id),
    posePar: text('pose_par').notNull(),
    poseLe: instant('pose_le').notNull().defaultNow()
  },
  (table) => [primaryKey({ columns: [table.annee, table.personneId, table.matiereId] })]
);
