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
import { boolean, date, index, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';
import { classes, matieres, personnes } from './personnes';

/** Une heure murale : un timestamp **sans** fuseau, et qui n'en veut pas. */
const heureMurale = (nom: string) => timestamp(nom, { mode: 'string', withTimezone: false });

/**
 * **La règle** — ce qui se répète. Cent trente-trois d'entre elles engendrent
 * l'année du centre.
 *
 * Elle ne nomme pas son professeur : il se déduit de la classe et de la
 * matière, la base tenant qu'il n'y en a qu'un. Le nommer ici serait une
 * troisième vérité.
 */
export const reglesSeance = pgTable(
  'regles_seance',
  {
    id: text('id').primaryKey(),
    annee: text('annee').notNull(),
    classeId: text('classe_id')
      .notNull()
      .references(() => classes.id),
    /** `G1` | `G2`, ou vide quand la règle vaut pour la classe entière. */
    groupeId: text('groupe_id'),
    /** `cours` | `tp` | `preparation`. */
    type: text('type').notNull(),
    matiereId: text('matiere_id')
      .notNull()
      .references(() => matieres.id),
    salle: text('salle'),
    debutLe: date('debut_le').notNull(),
    heureDebut: text('heure_debut').notNull(),
    heureFin: text('heure_fin').notNull(),
    /** RFC 5545, telle quelle : `FREQ=WEEKLY;BYDAY=TU;UNTIL=…`. */
    rrule: text('rrule').notNull(),
    /** Les dates retirées de la série, séparées par des virgules. */
    exdates: text('exdates')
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
  /** `trimestre|vacance|concentration|conseil|atelier|devoir|concours`. */
  type: text('type').notNull(),
  debutLe: date('debut_le').notNull(),
  finLe: date('fin_le').notNull(),
  heureDebut: text('heure_debut').notNull(),
  heureFin: text('heure_fin').notNull(),
  /** `planifiee` | `integree`. */
  etat: text('etat').notNull().default('planifiee'),
  integreeLe: instant('integree_le')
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
    groupeId: text('groupe_id'),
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
     * **Quand l'appel a été validé, et par qui.** Sa présence distingue « tous
     * présents » de « personne n'a fait l'appel » — deux états qui se
     * ressembleraient sans elle, et dont le second cache une absence.
     */
    appelLe: instant('appel_le'),
    appelPar: text('appel_par').references(() => personnes.id)
  },
  (table) => [
    index('seances_classe_debut').on(table.classeId, table.debut),
    index('seances_regle').on(table.regleId),
    index('seances_periode').on(table.periodeId)
  ]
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
