/**
 * **Les fils** (chantier 0.23) — des messages attachés à un objet du centre.
 *
 * Deux formes, une seule mécanique : la **discussion** d'une publication, que
 * lit quiconque lit la publication, et la **réclamation** d'un élève sur une
 * absence, une note ou une colle, qu'il porte seul face à la scolarité, et
 * qui s'ouvre puis se clôt.
 *
 * **Pas de clé étrangère vers l'objet** : les objets vivent dans plusieurs
 * tables, et la lecture le retrouve par sa nature. Qui lit, qui écrit, qui
 * modère se décide dans le module de l'objet, jamais ici.
 */
import { index, pgTable, primaryKey, text } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';
import { personnes } from './personnes';

/** `seance_de_colle` (0.22.2) : le fil d'un élève avec son colleur, sous la colle ; `annonce` (0.34) : le fil d'une annonce du mur ; `article` (0.36) : celui d'un article du blog ; `tipe` (0.90.3) : celui d'un élève avec son encadrant, sous sa carte. */
export type NatureDeFil = 'publication' | 'absence' | 'note' | 'colle' | 'seance_de_colle' | 'annonce' | 'article' | 'tipe' | 'recommandation';
export type FormeDeFil = 'discussion' | 'reclamation';
export type EtatDeReclamation = 'ouverte' | 'close';

export const fils = pgTable(
  'fils',
  {
    id: text('id').primaryKey(),
    nature: text('nature').$type<NatureDeFil>().notNull(),
    objetId: text('objet_id').notNull(),
    forme: text('forme').$type<FormeDeFil>().notNull(),
    /** L'élève qui réclame ; nul pour une discussion. */
    eleveId: text('eleve_id').references(() => personnes.id),
    /** Nul pour une discussion. */
    etat: text('etat').$type<EtatDeReclamation>(),
    creeLe: instant('cree_le').notNull().defaultNow(),
    closeLe: instant('close_le'),
    closePar: text('close_par')
  },
  (table) => [index('fils_etat').on(table.forme, table.etat)]
);

export const filsMessages = pgTable(
  'fils_messages',
  {
    id: text('id').primaryKey(),
    filId: text('fil_id')
      .notNull()
      .references(() => fils.id, { onDelete: 'cascade' }),
    /** L'adresse du centre de qui écrit. */
    auteur: text('auteur').notNull(),
    /** Tel qu'écrit : du Markdown, rendu à l'affichage. */
    texte: text('texte').notNull(),
    ecritLe: instant('ecrit_le').notNull().defaultNow(),
    corrigeLe: instant('corrige_le'),
    masqueLe: instant('masque_le'),
    masquePar: text('masque_par'),
    /** Le message du même fil auquel celui-ci répond (0.23.1) ; le rappel se compose à l'affichage. */
    reponseA: text('reponse_a')
  },
  (table) => [index('fils_messages_fil').on(table.filId, table.ecritLe)]
);

/** Le dernier avis envoyé, par fil et destinataire. */
export const filsAvis = pgTable(
  'fils_avis',
  {
    filId: text('fil_id')
      .notNull()
      .references(() => fils.id, { onDelete: 'cascade' }),
    destinataire: text('destinataire').notNull(),
    envoyeLe: instant('envoye_le').notNull()
  },
  (table) => [primaryKey({ columns: [table.filId, table.destinataire] })]
);
