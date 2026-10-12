/**
 * L'accès du socle à la base SIS — un client unique, posé paresseusement.
 *
 * La base vit dans son conteneur (`sis-db`, réseau `socle`), derrière
 * `SIS_DATABASE_URL` : aucun port publié, aucun identifiant dans le dépôt.
 * Le client se crée au premier appel, jamais au démarrage — un socle qui
 * tourne sans base SIS (elle n'existe pas encore, le module est éteint) ne
 * doit pas rater son démarrage pour une base qu'il n'allait pas toucher.
 */
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres, { type Sql } from 'postgres';
import * as schema from './schema';
import { logger } from '@/lib/logger';

let client: Sql | undefined;
let base: PostgresJsDatabase<typeof schema> | undefined;

/** La base est-elle déclarée ? Sans elle, le module sis n'existe pas. */
export function sisConfiguree(): boolean {
  return !!process.env.SIS_DATABASE_URL?.trim();
}

/** Le client drizzle sur la base SIS. Jette si elle n'est pas déclarée. */
export function baseSis(): PostgresJsDatabase<typeof schema> {
  const url = process.env.SIS_DATABASE_URL?.trim();

  if (!url) {
    throw new Error('SIS_DATABASE_URL manque — la base SIS n’est pas déclarée.');
  }

  if (!base) {
    // Les avis de la base (une recherche de mots vides, 0.34.1) ne sont pas
    // des erreurs : au niveau debug, pas sur la sortie à chaque frappe.
    client = postgres(url, { prepare: false, max: 5, onnotice: (avis) => logger.debug('SIS : avis de la base', { message: avis.message }) });
    base = drizzle(client, { schema });
  }

  return base;
}

/**
 * Le client postgres.js sous `baseSis()` — le même, pas un second : les
 * lectures écrites en SQL (`lib/taches-dues/`, partagées avec les tâches du
 * socle) le prennent ici. Jette si la base n'est pas déclarée.
 */
export function clientSis(): Sql {
  baseSis();
  return client as Sql;
}
