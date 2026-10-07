import { date, pgTable, text, time } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { personnes } from './personnes';
import { instant } from './colonnes';

/**
 * **Les tâches qu'une personne se pose** (0.29, lot 4) — *Mes tâches*. Le
 * jour et l'heure sont muraux et sans zone (`date`, `time`, en chaînes) ;
 * l'heure ne va pas sans le jour. Les tâches dues, elles, ne se stockent pas.
 */
export const tachesPersonnelles = pgTable('taches_personnelles', {
  id: text('id').primaryKey(),
  personneId: text('personne_id')
    .notNull()
    .references(() => personnes.id, { onDelete: 'cascade' }),
  titre: text('titre').notNull(),
  note: text('note'),
  jour: date('jour', { mode: 'string' }),
  heure: time('heure'),
  faiteLe: instant('faite_le'),
  creeLe: instant('cree_le')
    .notNull()
    .default(sql`now()`),
  modifieLe: instant('modifie_le')
    .notNull()
    .default(sql`now()`)
});

/**
 * **Les passages de l'horloge** (0.10.6) — par tâche de l'agenda, son
 * dernier passage et son issue. Un passage en échec compte comme passé :
 * il sonne une fois, et repasse à son heure suivante.
 */
export const horlogePassages = pgTable('horloge_passages', {
  tache: text('tache').primaryKey(),
  passeLe: instant('passe_le').notNull(),
  issue: text('issue', { enum: ['ok', 'echec'] }).notNull(),
  detail: text('detail')
});
