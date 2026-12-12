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
