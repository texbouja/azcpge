#!/usr/bin/env node
/**
 * **Le rappel du cahier de textes** — chantier 0.25, lot 5.
 *
 * Le soir, chaque professeur qui a tenu des séances de cours ou de TP restées
 * sans entrée reçoit **un** courrier qui les nomme (Sadik, 1ᵉʳ oct.). Une fois
 * par séance : la marque `cahier_rappels` s'en charge.
 *
 * Même chemin que le rappel d'appel (0.04.2) : un courrier, parce que c'est le
 * seul porteur de notification du socle ; une **identité de service**, parce
 * qu'un rappel automatique n'a personne derrière lui.
 *
 *   SIS_DATABASE_URL=… RAPPEL_ADRESSE=… RAPPEL_MOT_DE_PASSE=… \
 *     npx tsx scripts/rappeler-le-cahier.mjs [--pour-de-vrai]
 *
 * **Sans `--pour-de-vrai`, il n'envoie rien** et dit ce qu'il aurait fait.
 */
/* eslint-disable no-undef -- script node, hors globals navigateur de l'app */
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const requis = createRequire(join(RACINE, 'package.json'));
const { default: postgres } = await import(requis.resolve('postgres'));

const url = process.env.SIS_DATABASE_URL;
const adresse = process.env.RAPPEL_ADRESSE;
const motDePasse = process.env.RAPPEL_MOT_DE_PASSE;
const serveur = process.env.JMAP_SERVER_URL ?? 'https://mail.mpstar.ma';
const origine = process.env.AZCPGE_ORIGINE ?? 'https://az.mpstar.ma';
const pourDeVrai = process.argv.includes('--pour-de-vrai');


for (const [nom, v] of [
  ['SIS_DATABASE_URL', url],
  ['RAPPEL_ADRESSE', adresse],
  ['RAPPEL_MOT_DE_PASSE', motDePasse]
]) {
  if (!v) {
    console.error(`${nom} manque.`);
    process.exit(2);
  }
}

const sql = postgres(url, { prepare: false, max: 1 });

/**
 * La tâche vit dans `lib/taches/rappel-cahier.ts` (chantier 0.15) : ce script et la
 * tâche du socle (`/api/taches/rappel-cahier`) exécutent la même chose. Ce script la
 * mène sous le mot de passe de `sisadmin@` tant que Stalwart atteste ; après
 * le basculement, le cron frappe à la route du socle.
 */
const { rappelerLeCahier } = await import(join(RACINE, 'lib/taches/rappel-cahier.ts'));

const creds = {
  serverUrl: serveur,
  authHeader: `Basic ${Buffer.from(`${adresse}:${motDePasse}`).toString('base64')}`,
  username: adresse,
  hasSessionCookie: false,
  slot: 0,
  trusted: true
};

try {
  await rappelerLeCahier({ sql, creds, pourDeVrai, journal: (ligne) => console.log(ligne) }, origine);
} catch (erreur) {
  console.error(erreur?.message ?? erreur);
  process.exitCode = 2;
} finally {
  await sql.end({ timeout: 5 });
}
