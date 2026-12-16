/**
 * **Le temps du centre** — ce qui se répète, ce qui dure, ce qui a lieu, et ce
 * qu'on constate.
 *
 * **Les heures sont murales** partout où il s'agit d'un emploi du temps :
 * l'horloge du couloir, jamais un instant. Une heure qui porterait un fuseau
 * décalerait tout le trimestre au changement d'heure — et le piège n'est pas
 * théorique, il a décalé les 3 567 séances de la reprise (journal 0.03).
 *
 * Les seuls **instants** de ce module sont ceux qui datent un acte : quand
 * l'appel a été validé, quand une période a été intégrée, quand une absence a
 * été justifiée. Ceux-là portent leur fuseau, parce qu'un acte a eu lieu
 * quelque part.
 */
import { sql } from 'drizzle-orm';
import { boolean, date, index, integer, numeric, pgTable, primaryKey, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';
import { classes, matieres, personnes } from './personnes';

/** Une heure murale : un timestamp **sans** fuseau, et qui n'en veut pas. */
const heureMurale = (nom: string) => timestamp(nom, { mode: 'string', withTimezone: false });

/**
 * **Les types et les natures du temps** (chantier 0.03.10, migration 0164) —
 * ce que portent `regles_seance.type`, `seances.type`, `periodes.type`. La
 * direction les règle dans *Paramètres* ; la clé est un identifiant, le
 * libellé ce que l'écran dit. `systeme` : le socle en connaît le sens
 * (`lib/sis/natures.ts`), seul le libellé se règle.
 */
export const naturesDuTemps = pgTable('natures_du_temps', {
  id: text('id').primaryKey(),
  libelle: text('libelle').notNull(),
  /** Le libellé dans l'Agenda, s'il diffère : l'échéance du TIPE, le rattrapage d'une colle. */
  libelleAgenda: text('libelle_agenda'),
  /** Proposée comme *Type* dans l'emploi du temps. */
  regle: boolean('regle').notNull().default(false),
  /** Proposée comme *Nature* dans l'Agenda. */
  periode: boolean('periode').notNull().default(false),
  /** D'une période : `pose` (descend en séances), `interrompt` (spéciale), `rien`. */
  comportement: text('comportement').notNull().default('rien'),
  /** D'une règle : un autre professeur que celui du cours peut la tenir. */
  intervenant: boolean('intervenant').notNull().default(false),
  systeme: boolean('systeme').notNull().default(false),
  rang: integer('rang').notNull().default(100),
  modifieePar: text('modifiee_par')
});

/**
 * **La règle** — ce qui se répète. Cent trente-trois d'entre elles engendrent
 * l'année du centre.
 *
 * Elle ne nomme pas son professeur : il se déduit de la classe et de la
 * matière, la base tenant qu'il n'y en a qu'un. Le nommer ici serait une
 * troisième vérité. **Sauf un intervenant** (0.03.6) : une préparation peut
 * être tenue par un autre professeur que celui du cours ; ses séances le
 * portent comme leur remplaçant.
 */
export const reglesSeance = pgTable(
  'regles_seance',
  {
    id: text('id').primaryKey(),
    annee: text('annee').notNull(),
    classeId: text('classe_id')
      .notNull()
      .references(() => classes.id),
    /** `cours` | `td` | `tp` | `preparation` | `tipe`. */
    type: text('type').notNull(),
    /** Vide pour le TIPE seul, qui n'a pas de matière : tous ses encadrants y sont (0.90). */
    matiereId: text('matiere_id').references(() => matieres.id),
    salle: text('salle'),
    debutLe: date('debut_le').notNull(),
    heureDebut: text('heure_debut').notNull(),
    heureFin: text('heure_fin').notNull(),
    /** RFC 5545, telle quelle : `FREQ=WEEKLY;BYDAY=TU;UNTIL=…`. */
    rrule: text('rrule').notNull(),
    /** Les dates retirées de la série, séparées par des virgules. */
    exdates: text('exdates'),
    /** La cohorte *TP* du groupe ; vide quand la règle vaut pour la classe entière (0.14). */
    cohorteId: text('cohorte_id'),
    /**
     * **Elle pose aussi pendant les périodes spéciales** — vacances,
     * concentrations, concours blancs (0.03.2). Faux d'ordinaire.
     */
    periodesSpeciales: boolean('periodes_speciales').notNull().default(false),
    /** Qui intervient à la place du professeur de la matière ; vide d'ordinaire (0.03.6). */
    intervenantId: text('intervenant_id').references(() => personnes.id)
  },
  (table) => [index('regles_classe').on(table.classeId, table.annee)]
);

/**
 * **La période** — ce qui a une durée mais pas de récurrence : un trimestre,
 * des vacances, un concours blanc, un conseil.
 *
 * Deux états, et la différence se voit. *Planifiée* : elle n'existe que dans
 * l'agenda. *Intégrée* : ses séances sont dans les emplois du temps et les
 * feuilles d'appel. **L'intégration est un acte** — on ne publie pas en
 * enregistrant un formulaire, parce que publier fait sonner deux cents
 * téléphones.
 */
export const periodes = pgTable('periodes', {
  id: text('id').primaryKey(),
  annee: text('annee').notNull(),
  libelle: text('libelle').notNull(),
  /** `trimestre|vacance|concentration|conseil|atelier|devoir|concours|colloscope|colle|tipe`. */
  type: text('type').notNull(),
  debutLe: date('debut_le').notNull(),
  finLe: date('fin_le').notNull(),
  heureDebut: text('heure_debut').notNull(),
  heureFin: text('heure_fin').notNull(),
  /** `planifiee` | `integree`. */
  etat: text('etat').notNull().default('planifiee'),
  integreeLe: instant('integree_le'),
  /**
   * **La matière de l'événement, quand il en vise une.**
   *
   * Elle est connue dès la programmation — le planning du centre la donne
   * semaine par semaine —, bien avant qu'on sache ce que le devoir pèsera.
   * C'est pour n'avoir pas eu cette colonne que l'import de septembre l'a
   * mise dans le libellé, où rien ne pouvait la lire.
   *
   * Vide pour ce qui n'en porte pas : des vacances, un conseil, un concours
   * blanc qui couvre plusieurs matières.
   */
  matiereId: text('matiere_id').references(() => matieres.id),
  /** Ce que ses séances portent comme salle (0.03.10, migration 0167) ; vide, rien. Le rattrapage a la sienne. */
  salle: text('salle'),
  /** Une épreuve d'activité publiée (0.20.10, migration 0184) : ses séances entrent dans Mes tâches et Absences. */
  publieeLe: instant('publiee_le'),
  /**
   * **La sorte d'une échéance TIPE** (0.90) : `concours` (le portail SCEI)
   * ou `centre`. Vide pour toute autre nature.
   */
  sorte: text('sorte'),
  /** Ce que l'élève y fait, en Markdown tel qu'écrit (0.90, 24 oct.). */
  description: text('description'),
  /**
   * **Ses séances remplacent celles qu'elles chevauchent** (0.03.2) ; faux :
   * « Ne pas remplacer ». Faux pour les périodes intégrées avant 0143.
   */
  remplace: boolean('remplace').notNull().default(true)
});

export const periodesClasses = pgTable('periodes_classes', {
  periodeId: text('periode_id')
    .notNull()
    .references(() => periodes.id, { onDelete: 'cascade' }),
  classeId: text('classe_id')
    .notNull()
    .references(() => classes.id)
});

/**
 * **La séance** — ce qui a lieu. Elle sait d'où elle vient : d'une règle qui
 * se répète, ou d'une période qu'on a fait descendre.
 */
export const seances = pgTable(
  'seances',
  {
    id: text('id').primaryKey(),
    type: text('type').notNull(),
    annee: text('annee').notNull(),
    classeId: text('classe_id')
      .notNull()
      .references(() => classes.id),
    matiereId: text('matiere_id').references(() => matieres.id),
    debut: heureMurale('debut').notNull(),
    fin: heureMurale('fin').notNull(),
    salle: text('salle'),
    regleId: text('regle_id').references(() => reglesSeance.id, { onDelete: 'cascade' }),
    periodeId: text('periode_id').references(() => periodes.id, { onDelete: 'cascade' }),
    /** Reprise à la main : régénérer sa règle ne la touche plus. */
    detachee: boolean('detachee').notNull().default(false),
    /**
     * **Le remplaçant, quand il y en a un.** Vide dans le cas ordinaire, qui
     * veut dire « celui que l'affectation désigne ».
     */
    remplacantId: text('remplacant_id').references(() => personnes.id),
    /**
     * **Une colle nomme son colleur** (chantier 0.22) : la déduction par
     * l'affectation désignerait le professeur de la classe.
     */
    colleurId: text('colleur_id').references(() => personnes.id),
    /**
     * Le créneau du colloscope d'où la colle descend. Un ré-import le
     * remplace et le lien se relâche (`ON DELETE SET NULL`, migration 0056) ;
     * la clé étrangère n'est déclarée qu'en base, `colles.ts` lisant déjà ce
     * fichier.
     */
    creneauColleId: text('creneau_colle_id'),
    /**
     * **Le groupe de la séance** — une cohorte : de colle, de simulation, ou
     * de TP (la demi-classe d'un TP ou d'un cours dédoublé). Vide : la classe
     * entière. Son nom se lit chez elle (0.14).
     */
    cohorteId: text('cohorte_id'),
    /**
     * **Quand l'appel a été validé, et par qui.** Sa présence distingue « tous
     * présents » de « personne n'a fait l'appel » — deux états qui se
     * ressembleraient sans elle, et dont le second cache une absence.
     */
    appelLe: instant('appel_le'),
    /**
     * **Quand le rappel d'appel est parti** (sous-chantier 0.04.2).
     *
     * Il ne part qu'une fois : un rappel qui revient toutes les cinq minutes
     * devient un bruit qu'on filtre. Vide veut dire qu'aucun rappel n'est
     * parti — jamais « pas besoin ».
     */
    rappelAppelLe: instant('rappel_appel_le'),
    appelPar: text('appel_par').references(() => personnes.id)
  },
  (table) => [
    index('seances_classe_debut').on(table.classeId, table.debut),
    index('seances_regle').on(table.regleId),
    index('seances_periode').on(table.periodeId)
  ]
);

/**
 * **Les élèves d'une séance de colle ou de simulation** (0.22.23,
 * migration 0210). Le groupe la remplit quand la colle se pose ; passée, elle
 * ne change plus — un groupe refait ne réécrit pas l'histoire.
 */
export const seancesEleves = pgTable(
  'seances_eleves',
  {
    seanceId: text('seance_id')
      .notNull()
      .references(() => seances.id, { onDelete: 'cascade' }),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id)
  },
  (table) => [primaryKey({ columns: [table.seanceId, table.personneId] }), index('seances_eleves_personne').on(table.personneId)]
);

/**
 * **L'absence** — ce qu'on constate, puis ce qu'on justifie.
 *
 * Depuis le 19 sept., l'écran ne pose que des absences : présent est l'état
 * courant et ne se saisit pas. Les lignes `present` reprises de cpgesis
 * restent, parce qu'elles sont l'histoire.
 */
export const presences = pgTable(
  'presences',
  {
    id: text('id').primaryKey(),
    seanceId: text('seance_id')
      .notNull()
      .references(() => seances.id, { onDelete: 'cascade' }),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id),
    /** `present` | `absent`. */
    presence: text('presence').notNull(),
    constateePar: text('constatee_par').references(() => personnes.id),
    constateeLe: instant('constatee_le')
      .notNull()
      .default(sql`now()`),
    /** `constatee` | `justifiee`. */
    etat: text('etat').notNull().default('constatee'),
    justifieePar: text('justifiee_par').references(() => personnes.id),
    justifieeLe: instant('justifiee_le'),
    /**
     * **La date que porte le justificatif** — un certificat du 12 remis le 15.
     * Elle se saisit, et c'est pour cela qu'elle ne se confond pas avec
     * `justifieeLe`, qui est l'instant où la scolarité a tranché : l'une dit
     * quand l'élève était souffrant, l'autre quand le papier est arrivé.
     *
     * Une date, donc, et pas un instant : ce que porte un certificat n'a pas
     * d'heure.
     */
    dateJustificatif: date('date_justificatif'),
    motif: text('motif')
  },
  (table) => [
    uniqueIndex('presences_seance_personne').on(table.seanceId, table.personneId),
    index('presences_personne').on(table.personneId)
  ]
);

/**
 * **Le devoir — la face métier d'une période de nature `devoir`.**
 *
 * Il naît dans l'agenda et nulle part ailleurs (règle 6) : poser l'événement
 * fait naître son entrée du même geste. Ses **classes ne sont pas ici** — elles
 * vivent dans `periodesClasses`, écrites une seule fois, et ce sont elles, et
 * elles seules, qui rendent un devoir commun (règle 7).
 *
 * Sa **matière** n'est pas ici non plus, et son **trimestre** pas davantage :
 * la première vit sur la période, connue dès la programmation ; le second se
 * déduit de sa date (règle 8). Les tenir aux deux endroits les ferait
 * diverger, et l'un des deux rangerait des notes dans la mauvaise colonne de
 * bulletin.
 *
 * Ce qui reste ici est ce que l'agenda ne sait pas : le **coefficient**, qui
 * se décide dans l'écran des devoirs, et le **barème**, qui se saisit avec
 * les notes.
 */
export const devoirs = pgTable(
  'devoirs',
  {
    id: text('id').primaryKey(),
    /**
     * Un contre un avec la période, et **sans cascade** : la règle 10 refuse
     * de supprimer un devoir noté, et une cascade l'aurait emporté en silence.
     */
    periodeId: text('periode_id')
      .notNull()
      .references(() => periodes.id),
    /**
     * **Sur combien la copie a été notée — et rien de plus.**
     *
     * Vide tant que les notes ne sont pas saisies : le barème se décide avec
     * le sujet, pas avec la date, et un DS se programme des semaines à
     * l'avance. Un `20` posé d'office à la création dirait « su, et c'est 20 »
     * là où il faut dire « pas encore su ».
     *
     * **Il n'entre dans aucun calcul.** L'harmonisation lit les extrêmes
     * **effectifs** de l'épreuve, dans la table des notes ; s'appuyer sur le
     * barème donnerait une échelle qu'aucune copie n'atteint. Il se lit à côté
     * des notes, et il dit ce qu'elles valaient.
     */
    bareme: numeric('bareme', { precision: 6, scale: 2 }),
    /**
     * **Ce que le devoir pèse dans la moyenne de sa matière.**
     *
     * Il se décide dans l'écran des devoirs, avec le reste de ce qui juge —
     * pas à l'agenda, qui programme du temps. Un par défaut : un DS pèse une
     * fois sauf avis contraire.
     */
    coefficient: numeric('coefficient', { precision: 6, scale: 2 }).notNull().default('1'),
    /**
     * **La fourchette d'arrivée de l'harmonisation, sur 20.**
     *
     * Les extrêmes **effectifs** se prélèvent dans les notes ; celle-ci est
     * une décision du centre sur cette épreuve. Elle se saisit avec les notes,
     * à côté du barème : ni l'une ni l'autre n'est connue à la programmation.
     *
     * Vide tant qu'on n'a pas décidé — un `0`/`20` posé d'office dirait que le
     * centre a choisi de porter le plus faible à zéro, ce qui est un choix.
     *
     * **Sans elle, pas de note sur 20** : le barème est informatif et ne
     * divise rien, donc c'est l'harmonisation seule qui fait d'une note brute
     * une note de bulletin.
     */
    noteMin20: numeric('note_min_20', { precision: 4, scale: 2 }),
    noteMax20: numeric('note_max_20', { precision: 4, scale: 2 }),
    /**
     * **D'où viennent les notes** (0.22, lot 9, migration 0076) : nulle, des
     * copies saisies une à une ; `colles`, des évaluations de colle de la
     * matière sur le trimestre du devoir — lues à chaque calcul, jamais
     * écrites dans `notes`.
     */
    source: text('source'),
    creeLe: instant('cree_le')
      .notNull()
      .default(sql`now()`),
    creePar: text('cree_par').references(() => personnes.id),
    /**
     * **Le rendu** (0.04.4, migration 0110) : l'instant où la scolarité a
     * rendu l'épreuve. Avant, l'élève n'en lit pas la note ; après, elle ne
     * change plus sans un motif (`notesCorrections`). Il ne se reprend pas.
     */
    renduLe: instant('rendu_le'),
    renduPar: text('rendu_par').references(() => personnes.id)
  },
  (table) => [uniqueIndex('devoirs_periode').on(table.periodeId)]
);

/**
 * **Ce qui a changé après le rendu, et pourquoi** (0.04.4, migration 0110).
 *
 * Une ligne par élève dont la note a bougé, ou une ligne sans élève quand la
 * correction porte sur l'épreuve (le barème, la fourchette) : chaque élève lit
 * alors le même motif. La clé est l'épreuve et l'élève, non la ligne de note,
 * qui change d'identifiant à chaque saisie.
 */
export const notesCorrections = pgTable(
  'notes_corrections',
  {
    id: text('id').primaryKey(),
    devoirId: text('devoir_id')
      .notNull()
      .references(() => devoirs.id, { onDelete: 'cascade' }),
    personneId: text('personne_id').references(() => personnes.id),
    avantValeur: numeric('avant_valeur', { precision: 6, scale: 2 }),
    avantAbsent: boolean('avant_absent'),
    apresValeur: numeric('apres_valeur', { precision: 6, scale: 2 }),
    apresAbsent: boolean('apres_absent'),
    /** Ce que lit l'élève, tel que la scolarité l'a écrit. */
    motif: text('motif').notNull(),
    par: text('par').references(() => personnes.id),
    le: instant('le')
      .notNull()
      .default(sql`now()`)
  },
  (table) => [index('notes_corrections_devoir').on(table.devoirId), index('notes_corrections_personne').on(table.personneId)]
);

/**
 * **Une note naît à sa première saisie**, y compris quand cette saisie est
 * « absent » (règle 9).
 *
 * Créer deux cents lignes vides à la programmation d'un DS remplirait la base
 * d'entrées mortes, qu'une correction dans l'agenda laisserait orphelines sans
 * que personne les voie. C'est aussi ce qui distingue *pas encore corrigé* —
 * aucune ligne — de *copie non rendue* : une ligne, absente.
 */
export const notes = pgTable(
  'notes',
  {
    id: text('id').primaryKey(),
    devoirId: text('devoir_id')
      .notNull()
      .references(() => devoirs.id, { onDelete: 'cascade' }),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id),
    /**
     * **La note brute, et elle seule** : la seule chose que le correcteur ait
     * écrite. La note sur 20, la moyenne et le rang se calculent — les écrire
     * ici donnerait des chiffres d'avant que plus rien ne corrigerait.
     */
    valeur: numeric('valeur', { precision: 6, scale: 2 }),
    /**
     * **Une absence n'est pas un zéro** (règle 5) : elle sort du numérateur et
     * du dénominateur, n'a pas de rang, et n'entre pas dans les extrêmes qui
     * fixent l'échelle.
     */
    absent: boolean('absent').notNull().default(false),
    /** **La note sur 20 fixée à la main** (0.13.7, migration 0200) : vide, elle se calcule ; posée, elle vaut, hors de l'échelle des autres. */
    sur20Fixee: numeric('sur20_fixee', { precision: 5, scale: 2 }),
    /**
     * La fiche de qui a saisi, **quand il en a une**.
     *
     * La responsabilité nominative n'est pas ici : elle est dans `traces`, en
     * ajout seul, qui porte l'adresse et répond donc aussi pour les comptes
     * sans fiche — l'administration applicative en est un.
     */
    saisiePar: text('saisie_par').references(() => personnes.id),
    /**
     * **Qui a corrigé cette copie** — décidé à la saisie, ligne par ligne
     * (règle 26).
     *
     * Ce n'est pas `saisiePar` : celle-là dit qui a **tapé** la note — la
     * scolarité, qui tient la plume (règle 1) —, celle-ci dit qui a **corrigé
     * la copie**, un professeur qui ne la tape pas. Les confondre rendrait
     * illisible « ce que j'ai corrigé » dès que la saisie est déléguée,
     * c'est-à-dire toujours.
     *
     * Il appartient à la copie et non au devoir : un DS commun se corrige
     * d'ordinaire à plusieurs, mais rien ne garantit la répartition, et
     * l'annoncer d'avance serait à défaire au premier imprévu.
     */
    correcteurId: text('correcteur_id').references(() => personnes.id),
    saisieLe: instant('saisie_le')
      .notNull()
      .default(sql`now()`)
  },
  (table) => [
    uniqueIndex('notes_unique').on(table.devoirId, table.personneId),
    index('notes_devoir').on(table.devoirId),
    index('notes_personne').on(table.personneId),
    index('notes_correcteur').on(table.correcteurId)
  ]
);

/**
 * **Le professeur signale, la scolarité tranche** (règle 2).
 *
 * Il ne perd pas la vue, il perd la plume : la saisie revient à la scolarité
 * (règle 1), et qui voit une note fausse la **signale** plutôt que de la
 * corriger. Deux personnes qui corrigent la même note finissent par se
 * contredire, et le conflit se règle entre humains, pas entre versions.
 *
 * **Une demande, pas une version.** La note reste celle qui est saisie tant
 * que la demande n'est pas acceptée : garder deux valeurs obligerait tout ce
 * qui lit une note — moyenne, rang, bulletin — à choisir laquelle compte.
 *
 * Tranchée, la demande **ne disparaît pas** : c'est la trace du désaccord.
 */
export const rectifications = pgTable(
  'rectifications',
  {
    id: text('id').primaryKey(),
    noteId: text('note_id')
      .notNull()
      .references(() => notes.id, { onDelete: 'cascade' }),
    demandeePar: text('demandee_par')
      .notNull()
      .references(() => personnes.id),
    demandeeLe: instant('demandee_le')
      .notNull()
      .default(sql`now()`),
    /** Ce que le professeur croit juste — sans quoi l'écrit ne sert à rien. */
    valeurProposee: numeric('valeur_proposee', { precision: 6, scale: 2 }),
    absentPropose: boolean('absent_propose').notNull().default(false),
    motif: text('motif'),
    /** `demandee` | `acceptee` | `refusee`. */
    etat: text('etat').notNull().default('demandee'),
    trancheePar: text('tranchee_par').references(() => personnes.id),
    trancheeLe: instant('tranchee_le')
  },
  (table) => [
    index('rectifications_note').on(table.noteId)
  ]
);

/**
 * **La sixième colonne du bulletin** (règle 24).
 *
 * Le professeur perd la plume sur les notes (règle 1) et la garde sur le
 * commentaire. Elle se fait une fois par trimestre et par matière, sur la
 * base des notes, avant le conseil.
 *
 * **Le texte est du texte** : pas de balisage, pas de chaîne traduite, pas de
 * valeur recopiée d'ailleurs. Une appréciation vide n'existe pas — effacer le
 * champ retire la ligne, comme pour une note (règle 9).
 */
export const appreciationsDeTrimestre = pgTable(
  'appreciations_de_trimestre',
  {
    id: text('id').primaryKey(),
    annee: text('annee').notNull(),
    /** Le rang : le bulletin parle du premier trimestre, pas d'une ligne de table. */
    trimestre: integer('trimestre').notNull(),
    classeId: text('classe_id')
      .notNull()
      .references(() => classes.id),
    matiereId: text('matiere_id')
      .notNull()
      .references(() => matieres.id),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id),
    texte: text('texte').notNull(),
    /** Qui l'a écrite, **quand il a une fiche** — la trace porte l'adresse. */
    ecritePar: text('ecrite_par').references(() => personnes.id),
    ecriteLe: instant('ecrite_le')
      .notNull()
      .default(sql`now()`)
  },
  (table) => [
    uniqueIndex('appreciations_de_trimestre_unique').on(
      table.annee,
      table.trimestre,
      table.classeId,
      table.matiereId,
      table.personneId
    ),
    index('appreciations_de_trimestre_personne').on(table.personneId, table.annee, table.trimestre)
  ]
);

/**
 * **Ce que le professeur écrit sur une copie** (règle 24).
 *
 * Moins formelle que celle du bulletin, et **c'est sa valeur** : elle porte
 * les conseils pédagogiques qu'un élève peut suivre pendant qu'il s'en
 * souvient encore.
 */
export const appreciationsDeDevoir = pgTable(
  'appreciations_de_devoir',
  {
    id: text('id').primaryKey(),
    devoirId: text('devoir_id')
      .notNull()
      .references(() => devoirs.id, { onDelete: 'cascade' }),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id),
    texte: text('texte').notNull(),
    ecritePar: text('ecrite_par').references(() => personnes.id),
    ecriteLe: instant('ecrite_le')
      .notNull()
      .default(sql`now()`)
  },
  (table) => [uniqueIndex('appreciations_de_devoir_unique').on(table.devoirId, table.personneId)]
);

/**
 * **Le catalogue des barèmes** (règle 12).
 *
 * Un barème **ne décide de rien** : il ne s'adopte pas, ne s'attache à rien,
 * ne pèse sur aucun conseil. Il sert à *ne pas saisir quarante nombres à la
 * main* — on en charge un, les coefficients se déroulent dans la page du
 * conseil, et ce sont dès lors des nombres du conseil comme les autres.
 *
 * **Rien ne le référence**, et c'est volontaire : aucune clé étrangère ne
 * part d'ici vers un conseil. Le chargement **recopie**, il ne relie pas.
 * C'est ce qui rend vraies les deux conséquences de la règle 12 — la grille
 * d'origine ne bouge jamais, et un conseil tenu ne change plus de chiffres.
 */
export const baremes = pgTable(
  'baremes',
  {
    id: text('id').primaryKey(),
    /** L'école qui le publie. Vide pour un barème du centre. */
    ecole: text('ecole'),
    /** `MP` | `ECS` — les deux filières du centre, et rien d'autre. */
    filiere: text('filiere').notNull(),
    libelle: text('libelle').notNull(),
    /** D'où il vient : un coefficient sans source ne se vérifie pas. */
    source: text('source'),
    /**
     * **Vrai tant que personne ne l'a confronté à la publication officielle.**
     * Laisser croire qu'un barème relevé est un barème vérifié serait le plus
     * sûr moyen de produire une moyenne générale fausse sur un document
     * officiel.
     */
    aVerifier: boolean('a_verifier').notNull().default(true),
    /**
     * **Le barème par défaut de sa filière** (0.04.5, un au plus) : il pondère
     * la moyenne indicative de la carte d'un élève et vient en tête au
     * chargement d'un conseil — qui le recopie, et décide (règle 12).
     */
    parDefaut: boolean('par_defaut').notNull().default(false),
    creeLe: instant('cree_le')
      .notNull()
      .default(sql`now()`),
    creePar: text('cree_par').references(() => personnes.id)
  },
  (table) => [index('baremes_filiere').on(table.filiere, table.ecole)]
);

/** Ce qu'une matière pèse dans un barème, et sous quel nom l'école la nomme. */
export const baremesLignes = pgTable(
  'baremes_lignes',
  {
    id: text('id').primaryKey(),
    baremeId: text('bareme_id')
      .notNull()
      .references(() => baremes.id, { onDelete: 'cascade' }),
    matiereId: text('matiere_id')
      .notNull()
      .references(() => matieres.id),
    coefficient: numeric('coefficient', { precision: 5, scale: 2 }).notNull(),
    /** Le nom de l'épreuve chez l'école — sans lui, une transcription ne se relit pas. */
    intituleSource: text('intitule_source')
  },
  (table) => [uniqueIndex('baremes_lignes_unique').on(table.baremeId, table.matiereId)]
);

/**
 * **Le conseil de classe** (règles 15 à 17).
 *
 * Il naît dans l'agenda, et **sa sélection de classes est auto-suffisante** :
 * elle vit dans `periodesClasses` et n'est pas recopiée ici — la recopier
 * donnerait deux vérités à départager.
 *
 * **Trois états, et non deux** : un bulletin se décide en conseil de classe,
 * pas par une décision personnelle. La disposition est légale, et elle impose
 * l'étape où l'on attend les validations.
 */
export const conseils = pgTable('conseils', {
  id: text('id').primaryKey(),
  /** L'événement d'Agenda d'avant 0.04.13 ; vide pour un conseil né de l'écran. */
  periodeId: text('periode_id')
    .unique()
    .references(() => periodes.id, { onDelete: 'cascade' }),
  annee: text('annee').notNull(),
  trimestre: integer('trimestre').notNull(),
  /** **Le niveau du conseil** (0.04.13, migration 0197) : ses classes sont celles du niveau. */
  niveau: text('niveau'),
  /** La grille de coefficients choisie (0.04.13, migration 0198) — recopiée dans l'en-tête, retenue pour le sélecteur. */
  baremeId: text('bareme_id').references(() => baremes.id, { onDelete: 'set null' }),
  /** `delibere` | `attente_validations` | `clos`. */
  etat: text('etat').notNull().default('delibere'),
  /**
   * **La mesure d'exception** (règle 18). Elle ne déplace pas les poids des
   * professeurs : elle ajoute cinquante points à la voix du superStaff et
   * monte le seuil à quatre-vingt-dix.
   */
  exception: boolean('exception').notNull().default(false),
  exceptionPar: text('exception_par').references(() => personnes.id),
  exceptionLe: instant('exception_le'),
  /** **Ce qui a manqué reste écrit** : 71 % ne se lit pas comme 100 %. */
  closLe: instant('clos_le'),
  poidsAppele: numeric('poids_appele', { precision: 8, scale: 2 }),
  poidsAtteint: numeric('poids_atteint', { precision: 8, scale: 2 }),
  ouvertLe: instant('ouvert_le')
    .notNull()
    .default(sql`now()`),
  ouvertPar: text('ouvert_par').references(() => personnes.id)
});

/**
 * **L'en-tête du conseil : ses coefficients.**
 *
 * Chargés d'un barème puis édités **ici** (règle 12). Rien ne référence le
 * barème — le chargement recopie, et c'est ce qui fait qu'un conseil tenu ne
 * change plus de chiffres.
 */
export const conseilsCoefficients = pgTable(
  'conseils_coefficients',
  {
    id: text('id').primaryKey(),
    conseilId: text('conseil_id')
      .notNull()
      .references(() => conseils.id, { onDelete: 'cascade' }),
    matiereId: text('matiere_id')
      .notNull()
      .references(() => matieres.id),
    coefficient: numeric('coefficient', { precision: 5, scale: 2 }).notNull()
  },
  (table) => [uniqueIndex('conseils_coefficients_unique').on(table.conseilId, table.matiereId)]
);

/** Ce que le conseil décide, élève par élève. */
export const conseilsEleves = pgTable(
  'conseils_eleves',
  {
    id: text('id').primaryKey(),
    conseilId: text('conseil_id')
      .notNull()
      .references(() => conseils.id, { onDelete: 'cascade' }),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id),
    /** L'appréciation globale du conseil — celle du document entier (règle 11). */
    appreciation: text('appreciation'),
    /** `passe` | `redouble` | `reoriente` — au troisième trimestre seulement (règle 25). */
    decision: text('decision'),
    /** La classe qui se forme n'est pas toujours celle du conseil (règle 25). */
    classeDestinationId: text('classe_destination_id').references(() => classes.id),
    decidePar: text('decide_par').references(() => personnes.id),
    decideLe: instant('decide_le')
  },
  (table) => [
    uniqueIndex('conseils_eleves_unique').on(table.conseilId, table.personneId),
    index('conseils_eleves_personne').on(table.personneId)
  ]
);

/**
 * **Qui a validé la clôture d'un conseil** (règles 17 et 18).
 *
 * Un bulletin se décide en conseil de classe, pas par une décision
 * personnelle : la disposition est légale, et chaque validation est
 * **nominative et datée** — c'est ce qui fait la valeur du document produit
 * ensuite.
 *
 * **Le poids est celui porté au moment de valider.** Le conseil édite son
 * en-tête jusqu'à la clôture ; recalculer une validation d'hier avec le
 * barème d'aujourd'hui reviendrait à faire dire à quelqu'un autre chose que
 * ce qu'il a dit.
 */
export const conseilsValidations = pgTable(
  'conseils_validations',
  {
    id: text('id').primaryKey(),
    conseilId: text('conseil_id')
      .notNull()
      .references(() => conseils.id, { onDelete: 'cascade' }),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id),
    /** La somme de ses charges : il vote **une fois, du cumul de ce qu'il porte**. */
    poids: numeric('poids', { precision: 8, scale: 2 }).notNull(),
    /** La voix du superStaff qui préside : nulle en voie ordinaire. */
    preside: boolean('preside').notNull().default(false),
    valideLe: instant('valide_le')
      .notNull()
      .default(sql`now()`)
  },
  (table) => [
    uniqueIndex('conseils_validations_unique').on(table.conseilId, table.personneId),
    index('conseils_validations_personne').on(table.personneId)
  ]
);

/**
 * **Ce que le conseil a gelé — un devoir, une note, un coefficient.**
 *
 * **Pas une moyenne.** Une moyenne se recalcule au moment de son import dans
 * le bulletin (règle 3) ; ce qui se gèle, c'est l'entrée la plus fine, le
 * tuple qui **sert** à la calculer — la note déjà harmonisée d'un devoir, et
 * le coefficient qu'il portait à l'instant de la clôture. Une ligne par
 * (conseil, élève, devoir) : seulement pour les devoirs qui **pèsent**
 * réellement dans la moyenne de leur matière — un devoir sans note pour cet
 * élève, ou de coefficient nul, ne laisse aucune ligne, comme il ne pesait
 * déjà rien avant le gel (règle 5).
 *
 * **Pourquoi la note harmonisée, et non la brute** : l'harmonisation porte
 * sur l'épreuve entière, toutes classes confondues (règle 4). Ne geler que la
 * note brute laisserait un bulletin déjà validé dériver si une autre classe,
 * dont le conseil n'est pas clos, voit sa copie corrigée après coup.
 *
 * **Le gel se dégèle** (règle 31, portée au conseil) : la mesure d'exception
 * rouvre un conseil clos en vidant ces lignes et les validations, pour un
 * nouveau tour.
 */
/**
 * **Un accès à usage unique au bulletin d'un élève** (chantier 0.04, lot 9,
 * §3 du plan).
 *
 * **La direction pose, l'élève consomme.** `valeur` est le secret qui figure
 * dans l'URL — distinct de `id` : la clé primaire d'une table ne devient
 * jamais, en soi, une valeur qu'on distribue. Il ne donne accès qu'au
 * bulletin d'**un** élève, dans **un** conseil, et `consomme_le` — posé à la
 * première lecture réussie, et à elle seule — en fait un jeton à usage
 * unique plutôt qu'un lien qui resterait ouvert.
 */
export const bulletinsJetons = pgTable(
  'bulletins_jetons',
  {
    id: text('id').primaryKey(),
    valeur: text('valeur').notNull(),
    conseilId: text('conseil_id')
      .notNull()
      .references(() => conseils.id, { onDelete: 'cascade' }),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id),
    creeLe: instant('cree_le')
      .notNull()
      .default(sql`now()`),
    creePar: text('cree_par').references(() => personnes.id),
    expireLe: instant('expire_le').notNull(),
    consommeLe: instant('consomme_le')
  },
  (table) => [
    uniqueIndex('bulletins_jetons_valeur').on(table.valeur),
    index('bulletins_jetons_conseil_personne').on(table.conseilId, table.personneId)
  ]
);

export const conseilsNotesGelees = pgTable(
  'conseils_notes_gelees',
  {
    id: text('id').primaryKey(),
    conseilId: text('conseil_id')
      .notNull()
      .references(() => conseils.id, { onDelete: 'cascade' }),
    personneId: text('personne_id')
      .notNull()
      .references(() => personnes.id),
    devoirId: text('devoir_id')
      .notNull()
      .references(() => devoirs.id),
    /** Recopiée pour le rassemblement par matière — le devoir ne bouge pas de matière une fois gelé. */
    matiereId: text('matiere_id')
      .notNull()
      .references(() => matieres.id),
    /** Sur 20, déjà harmonisée. */
    note: numeric('note', { precision: 5, scale: 2 }).notNull(),
    /** Le coefficient du devoir, tel qu'il pesait à l'instant du gel. */
    coefficient: numeric('coefficient', { precision: 6, scale: 2 }).notNull(),
    geleeLe: instant('gelee_le')
      .notNull()
      .default(sql`now()`)
  },
  (table) => [
    uniqueIndex('conseils_notes_gelees_unique').on(table.conseilId, table.personneId, table.devoirId),
    index('conseils_notes_gelees_conseil').on(table.conseilId, table.personneId),
    index('conseils_notes_gelees_matiere').on(table.conseilId, table.matiereId)
  ]
);
