import { boolean, customType, pgTable, text } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { instant } from './colonnes';

const octets = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });

/**
 * **Les vidéos, vues de chez nous** (0.67) : le titre et la vignette d'une
 * vidéo YouTube, demandés **une fois** par le serveur, à la première lecture,
 * puis servis par le socle — le navigateur du lecteur ne parle à YouTube
 * qu'au clic. `integrable` faux : YouTube refuse qu'on l'embarque, le cadre
 * ouvre alors l'URL d'origine dans un nouvel onglet.
 */
export const mediasVideos = pgTable('medias_videos', {
  id: text('id').primaryKey(),
  titre: text('titre'),
  vignette: octets('vignette'),
  vignetteType: text('vignette_type'),
  integrable: boolean('integrable').notNull().default(true),
  lueLe: instant('lue_le')
    .notNull()
    .default(sql`now()`)
});
