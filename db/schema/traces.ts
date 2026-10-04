/**
 * La trace — **en ajout seul**, et ce n'est pas une table comme les autres.
 *
 * Ce qui s'y écrit : **toute écriture**, **toute consultation sensible**, et
 * **tout refus de portée** — une série de refus est le signe d'une tentative,
 * et c'est la raison pour laquelle on écrit aussi ce qui n'a pas eu lieu.
 *
 * **Aucune mise à jour, aucune suppression.** Une trace qui s'efface ne trace
 * rien, et la migration le grave : un déclencheur, pas une convention qu'un
 * code pressé contournerait.
 */
import { sql } from 'drizzle-orm';
import { index, jsonb, pgTable, text } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';

export const traces = pgTable(
  'traces',
  {
    id: text('id').primaryKey(),
    /** Un instant, et non une heure murale : c'est l'ordre des faits qui compte. */
    quand: instant('quand')
      .notNull()
      .default(sql`now()`),
    /** Qui demandait. Vide pour un visiteur, ce qui est déjà un renseignement. */
    sujetId: text('sujet_id'),
    role: text('role').notNull(),
    /** `ecriture` | `consultation` | `refus`. */
    genre: text('genre').notNull(),
    /** Le type d'objet, tel que le contrôle d'accès le nomme. */
    objet: text('objet').notNull(),
    objetId: text('objet_id'),
    /** Ce qu'il faut pour comprendre, en texte. Jamais un secret, jamais une note. */
    detail: text('detail')
  },
  (table) => [
    index('traces_quand').on(table.quand),
    index('traces_sujet').on(table.sujetId, table.quand),
    index('traces_objet').on(table.objet, table.objetId)
  ]
);

/**
 * Les paramètres d'exploitation — **la configuration qui se règle à l'écran**.
 *
 * Une clé plate, il n'y a pas d'arbre ici. `fuseau` porte le fuseau du centre
 * (`Africa/Casablanca`) : **le fuseau est une propriété du centre**, les
 * fonctions d'horloge le prennent en argument — aucun code n'en porte en dur.
 */
export const parametres = pgTable('parametres', {
  cle: text('cle').primaryKey(),
  valeur: text('valeur').notNull(),
  modifieLe: instant('modifie_le')
    .notNull()
    .default(sql`now()`),
  modifiePar: text('modifie_par')
});
/**
 * **Le journal** (0.18, migration 0112) — ce qui s'est passé dans le centre,
 * lisible par la direction. Distinct de l'audit (`traces`) : posé dans l'UX
 * et pour durer, il porte des données fixées par sorte
 * (`lib/sis/evenements.ts`), dont la phrase se compose à l'écran.
 */
export const evenements = pgTable(
  'evenements',
  {
    id: text('id').primaryKey(),
    quand: instant('quand')
      .notNull()
      .default(sql`now()`),
    sorte: text('sorte').notNull(),
    /** L'adresse de qui a fait, ou de qui est arrivé. */
    acteur: text('acteur'),
    objet: text('objet'),
    objetId: text('objet_id'),
    classeIds: text('classe_ids').array().notNull().default(sql`'{}'`),
    donnees: jsonb('donnees').notNull().default(sql`'{}'::jsonb`)
  },
  (table) => [index('evenements_quand').on(table.quand), index('evenements_sorte').on(table.sorte, table.quand)]
);
