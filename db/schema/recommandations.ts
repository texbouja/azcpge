/**
 * **Les lettres de recommandation** (chantier 0.97) — les organismes à qui
 * l'on écrit, et les modèles que la direction dépose. Migration :
 * `db/migrations/0203-les-lettres-de-recommandation.sql`.
 *
 * Le fichier d'un modèle vit dans le Drive du centre (`noeud`) : la ligne
 * dit ce qu'il vise, le fichier ce qu'il contient.
 */
import { sql } from 'drizzle-orm';
import { index, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';
import { personnes } from './personnes';

export const recoOrganismes = pgTable(
  'reco_organismes',
  {
    id: text('id').primaryKey(),
    nom: text('nom').notNull(),
    creePar: text('cree_par').notNull(),
    creeLe: instant('cree_le')
      .notNull()
      .default(sql`now()`)
  },
  (table) => [uniqueIndex('reco_organismes_nom').on(sql`lower(${table.nom})`)]
);

export const recoModeles = pgTable(
  'reco_modeles',
  {
    id: text('id').primaryKey(),
    nom: text('nom').notNull(),
    /** L'organisme visé ; nul : tout organisme. */
    organismeId: text('organisme_id').references(() => recoOrganismes.id),
    /** L'enseignant visé ; nul : tout enseignant. */
    enseignantId: text('enseignant_id').references(() => personnes.id),
    /** Le fichier, dans le Drive du centre. */
    noeud: text('noeud').notNull(),
    nomDuFichier: text('nom_du_fichier').notNull(),
    deposePar: text('depose_par').notNull(),
    deposeLe: instant('depose_le')
      .notNull()
      .default(sql`now()`)
  },
  (table) => [index('reco_modeles_vise').on(table.enseignantId, table.organismeId)]
);

/**
 * **Une demande, et la lettre qu'elle devient** (chantier 0.97, lots 3 à 5).
 *
 * | état | ce qu'il dit |
 * | --- | --- |
 * | `demandee` | l'élève a demandé ; l'enseignant n'a pas répondu |
 * | `declinee` | l'enseignant a décliné |
 * | `a_ecrire` | la lettre est née, chez l'enseignant |
 * | `remise` | le PDF est figé ; l'élève le télécharge |
 * | `rouverte` | l'enseignant la reprend ; l'élève garde le PDF précédent |
 *
 * La lettre vit dans le *Files* de l'enseignant (`lettreCompte`,
 * `lettreNoeud`), son PDF à côté (`pdfNoeud`).
 */
export const recoDemandes = pgTable(
  'reco_demandes',
  {
    id: text('id').primaryKey(),
    annee: text('annee').notNull(),
    eleveId: text('eleve_id')
      .notNull()
      .references(() => personnes.id),
    enseignantId: text('enseignant_id')
      .notNull()
      .references(() => personnes.id),
    organismeId: text('organisme_id')
      .notNull()
      .references(() => recoOrganismes.id),
    precision: text('precision'),
    /** Le jour mural limite, `AAAA-MM-JJ` ; nul : aucune. */
    dateLimite: text('date_limite'),
    /** `direction` | `eleve`. */
    origine: text('origine').notNull(),
    etat: text('etat').notNull(),
    demandeePar: text('demandee_par').notNull(),
    demandeeLe: instant('demandee_le')
      .notNull()
      .default(sql`now()`),
    reponduLe: instant('repondu_le'),
    modeleId: text('modele_id').references(() => recoModeles.id),
    lettreCompte: text('lettre_compte'),
    lettreNoeud: text('lettre_noeud'),
    pdfNoeud: text('pdf_noeud'),
    remiseLe: instant('remise_le')
  },
  (table) => [index('reco_demandes_eleve').on(table.annee, table.eleveId), index('reco_demandes_enseignant').on(table.annee, table.enseignantId)]
);
