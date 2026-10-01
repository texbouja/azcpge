/**
 * **Le cahier de textes** (chantier 0.25) — une entrée par séance de cours ou
 * de TP, écrite par qui la tient, contrôlée en lecture seule par la
 * direction. La séance dit la classe, la matière et le jour : rien n'en est
 * recopié ici.
 */
import { date, pgTable, text } from 'drizzle-orm/pg-core';
import { instant } from './colonnes';
import { seances } from './temps';

export type ModeDeCahier = 'markdown' | 'riche';

export const cahierEntrees = pgTable('cahier_entrees', {
  seanceId: text('seance_id')
    .primaryKey()
    .references(() => seances.id, { onDelete: 'restrict' }),
  /** `markdown`, ou `riche` : le JSON de l'éditeur, tel qu'écrit. */
  mode: text('mode').$type<ModeDeCahier>().notNull(),
  /** Ce qui a été fait. */
  contenu: text('contenu').notNull().default(''),
  /** Ce qui est donné. */
  travail: text('travail').notNull().default(''),
  /** Le jour où le travail est attendu, mural. */
  travailPour: date('travail_pour', { mode: 'string' }),
  auteur: text('auteur').notNull(),
  creeLe: instant('cree_le').notNull().defaultNow(),
  modifieeLe: instant('modifiee_le')
});

/** Le rappel du soir, une fois par séance. */
export const cahierRappels = pgTable('cahier_rappels', {
  seanceId: text('seance_id')
    .primaryKey()
    .references(() => seances.id, { onDelete: 'cascade' }),
  envoyeLe: instant('envoye_le').notNull()
});
