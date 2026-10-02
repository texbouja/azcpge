#!/usr/bin/env node
/**
 * **Le rappel d'appel** — sous-chantier 0.04.2, lot 1.
 *
 * Trente minutes après le début d'une séance dont l'appel n'est pas fait,
 * celui qui la tient reçoit un mail.
 *
 * **Pourquoi un mail, et pas une notification.** Un push JMAP ne transporte
 * aucun contenu applicatif (RFC 8620 §7) : il annonce qu'un compte a changé,
 * et le client va lire. Le socle n'abonne que `EmailDelivery`. Le courrier est
 * donc le seul porteur de notification disponible — et il a l'avantage de
 * **dégrader proprement** : sans permission de notification, le message attend
 * dans la boîte au lieu de sonner. Le rappel ne tombe pas, il se tait.
 *
 * **Pourquoi pas une alarme de calendrier.** Stalwart sait en envoyer
 * (`CalendarAlarm`), mais une alarme part à un décalage fixe,
 * inconditionnellement : elle ne peut pas savoir si l'appel a été fait.
 *
 * **Pourquoi une identité de service.** Un rappel automatique n'a personne
 * derrière lui : il ne peut pas emprunter la boîte de qui agit, comme le fait
 * l'invitation. Il part de `sisadmin@mpstar.ma`, dont le mot de passe vit dans
 * `/opt/secrets/comptes/` et nulle part ailleurs.
 *
 *   SIS_DATABASE_URL=… RAPPEL_ADRESSE=… RAPPEL_MOT_DE_PASSE=… \
 *     npx tsx scripts/rappeler-l-appel.mjs [--pour-de-vrai]
 *
 * **`tsx` et non `node`** : le script importe les modules de l'application
 * (`lib/sis/rappel-appel.ts`, `lib/sis/courrier.ts`) pour que la règle ne soit
 * écrite qu'une fois. Node sait dépouiller les types, mais pas résoudre
 * l'alias `@/` du `tsconfig` — `tsx` fait les deux.
 *
 * **Sans `--pour-de-vrai`, il n'envoie rien** et dit ce qu'il aurait fait.
 * C'est le défaut : un script qui écrit au premier lancement ne se relit pas
 * avant d'avoir déjà écrit.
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
 * La tâche vit dans `lib/taches/rappel-appel.ts` (chantier 0.15) : ce script et la
 * tâche du socle (`/api/taches/rappel-appel`) exécutent la même chose. Ce script la
 * mène sous le mot de passe de `sisadmin@` tant que Stalwart atteste ; après
 * le basculement, le cron frappe à la route du socle.
 */
const { rappelerLAppel } = await import(join(RACINE, 'lib/taches/rappel-appel.ts'));

const creds = {
  serverUrl: serveur,
  authHeader: `Basic ${Buffer.from(`${adresse}:${motDePasse}`).toString('base64')}`,
  username: adresse,
  hasSessionCookie: false,
  slot: 0,
  trusted: true
};

try {
  await rappelerLAppel({ sql, creds, pourDeVrai, journal: (ligne) => console.log(ligne) });
} catch (erreur) {
  console.error(erreur?.message ?? erreur);
  process.exitCode = 2;
} finally {
  await sql.end({ timeout: 5 });
}
