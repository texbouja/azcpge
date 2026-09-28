#!/usr/bin/env node
/**
 * **La commande de migration de la base SIS. Elle ne part jamais au démarrage.**
 *
 * C'est une règle du projet, reprise telle quelle : une migration touche des
 * données qui ne se refont pas, et une migration interrompue à mi-chemin ne se
 * reprend pas en relançant la commande. Une application qui migre en démarrant
 * migre donc au pire moment — pendant un déploiement, en plusieurs exemplaires,
 * sans que personne regarde.
 *
 * Trois gardes, dans cet ordre, aucune facultative :
 *
 * 1. **Une étape nommée.** `node scripts/migrer-sis.mjs` ne fait rien : il dit
 *    ce qu'il ferait. Il faut `--appliquer` pour qu'un octet parte. Un geste
 *    qui compte se demande deux fois.
 * 2. **Un verrou d'avis PostgreSQL.** Deux migrations simultanées — deux
 *    terminaux, deux conteneurs — écrivent l'une sur l'autre.
 *    `pg_try_advisory_lock` refuse la seconde au lieu de la laisser entrer.
 * 3. **Une sauvegarde d'abord.** Le script la prend lui-même : `pg_dump` s'il
 *    est installé, sinon un vidage des données par le pilote — `COPY … TO
 *    STDOUT`, table par table. Les données de la base SIS ne se refont pas ;
 *    rien ne part sans qu'une copie existe. L'exception est la base qui ne
 *    porte encore aucune de nos tables : il n'y a rien à perdre.
 *
 * Et une règle qui se rappelle ici faute de pouvoir s'écrire dans le code :
 * **jamais de migration destructive dans le même passage qu'un déploiement.**
 * On déploie le code qui tolère les deux formes, puis on migre.
 *
 * La base ne publie aucun port : le script se lance dans un conteneur qui
 * partage le réseau `socle` (le conteneur jetable d'exploitation, ou `docker
 * exec` dans le socle), `SIS_DATABASE_URL` pointant sur le service `sis-db`.
 *
 *   node scripts/migrer-sis.mjs                     dit ce qui reste à appliquer
 *   node scripts/migrer-sis.mjs --appliquer         applique, après sauvegarde
 *   node scripts/migrer-sis.mjs --appliquer --sauvegarde=/chemin/dump.sql
 *
 * **La sauvegarde va dans le volume nommé `sis-sauvegardes`**, par
 * `scripts/sauvegarder-sis.sh` sous `deploy` (0.10.1, lot 4) : jamais dans
 * l'arbre de travail, d'où `COPY . .` la recopiait dans le cache de chaque
 * construction (incident du 28 sept.). `SIS_SAUVEGARDES=<dossier>` garde
 * l'ancienne voie, pour une machine sans Docker ; à dire explicitement.
 */
/* eslint-disable no-undef -- node script run outside the app's browser globals */
import { execFileSync } from 'node:child_process';
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync
} from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RACINE = join(fileURLToPath(new URL('.', import.meta.url)), '..');

/**
 * Le pilote est une dépendance du dépôt racine (le fork), comme toute la base.
 * On le demande là où il est déclaré — jamais une copie en double, qui finirait
 * sur deux versions divergentes et muettes.
 */
const { default: postgres } = await import(
  createRequire(join(RACINE, 'package.json')).resolve('postgres')
);

const MIGRATIONS = join(RACINE, 'db', 'migrations');
/** Un dossier explicite ; sinon le volume nommé, par `scripts/sauvegarder-sis.sh`. */
const SAUVEGARDES = process.env.SIS_SAUVEGARDES ?? null;

/**
 * La clé du verrou d'avis. Un entier arbitraire mais **stable** et propre au
 * SIS : deux valeurs différentes ne se verrouillent pas l'une l'autre, ce qui
 * ferait croire à un verrou tout en laissant passer.
 */
const VERROU = 70_008;

const arguments_ = process.argv.slice(2);
const appliquer = arguments_.includes('--appliquer');
const sauvegardeDonnee = arguments_
  .find((a) => a.startsWith('--sauvegarde='))
  ?.slice('--sauvegarde='.length);

const url = process.env.SIS_DATABASE_URL;

if (!url) {
  console.error('SIS_DATABASE_URL manque. Voir azcpge.env.');
  process.exit(2);
}

// Les avis de PostgreSQL — « existe déjà, ignoré » — se disent en une ligne.
// Le pilote les rend autrement en objets de vingt lignes, et une migration dont
// la sortie est illisible est une migration qu'on cesse de lire.
const sql = postgres(url, {
  prepare: false,
  max: 1,
  onnotice: (avis) => console.log(`  · ${avis.message}`)
});

async function terminer(code) {
  await sql.end({ timeout: 5 });
  process.exit(code);
}

/** Les migrations du dossier, dans l'ordre de leur numéro. */
function migrations() {
  return readdirSync(MIGRATIONS)
    .filter((nom) => nom.endsWith('.sql'))
    .sort();
}

await sql`
  CREATE TABLE IF NOT EXISTS _migrations (
    nom        text PRIMARY KEY,
    appliquee  timestamptz NOT NULL DEFAULT now()
  )
`;

const deja = new Set((await sql`SELECT nom FROM _migrations`).map((ligne) => ligne.nom));
const restantes = migrations().filter((nom) => !deja.has(nom));

console.log(`${deja.size} migration(s) déjà appliquée(s).`);

if (restantes.length === 0) {
  console.log('Rien à appliquer. La base est à jour.');
  await terminer(0);
}

console.log(`\n${restantes.length} à appliquer :`);
for (const nom of restantes) console.log(`  ${nom}`);

if (!appliquer) {
  console.log('\nRien n’a été écrit. Relancer avec --appliquer pour que ça parte.');
  await terminer(0);
}

/** La base porte-t-elle déjà quelque chose de nous ? */
const [{ nos_tables: nosTables }] = await sql`
  SELECT count(*)::int AS nos_tables
  FROM information_schema.tables
  WHERE table_schema = 'public' AND table_name <> '_migrations'
`;

if (nosTables > 0) {
  const chemin = sauvegardeDonnee ?? (await sauvegarder());

  if (!chemin) {
    console.error(
      '\nLa base porte des données et aucune sauvegarde n’a pu être prise.\n' +
        'Prendre un dump, puis relancer avec --sauvegarde=<fichier>. ' +
        'Sauvegarde d’abord : la règle n’a pas d’exception.'
    );
    await terminer(2);
  }

  // Dans le volume, c'est le script qui a vérifié le fichier (`test -s`).
  const dansLeVolume = !sauvegardeDonnee && !SAUVEGARDES;
  if (!dansLeVolume && (!existsSync(chemin) || statSync(chemin).size === 0)) {
    console.error(`\nLa sauvegarde « ${chemin} » n’existe pas ou est vide.`);
    await terminer(2);
  }

  console.log(`\nSauvegarde : ${chemin}${dansLeVolume ? '' : ` (${statSync(chemin).size} octets)`}.`);
} else {
  console.log('\nLa base ne porte aucune de nos tables : rien à sauvegarder.');
}

/**
 * Le volume nommé, par `scripts/sauvegarder-sis.sh` sous `deploy` ; ou, dans
 * un dossier explicite, `pg_dump` s'il est là, sinon un vidage par le pilote.
 * Rien de tout cela n'est un repli silencieux : un échec rend `null`, et la
 * migration s'arrête.
 */
async function sauvegarder() {
  if (!SAUVEGARDES) {
    try {
      const sortie = execFileSync('sudo', ['-n', '-u', 'deploy', '--', join(RACINE, 'scripts', 'sauvegarder-sis.sh'), 'avant-migration'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'inherit']
      });
      return sortie.trim().split('\n').pop() || null;
    } catch {
      console.error('  · la sauvegarde dans le volume a échoué (sudo -u deploy, Docker).');
      return null;
    }
  }

  mkdirSync(SAUVEGARDES, { recursive: true });

  const horodatage = new Date().toISOString().replace(/[:.]/g, '-');
  const chemin = join(SAUVEGARDES, `avant-migration-${horodatage}.sql`);

  try {
    execFileSync('pg_dump', ['--no-owner', '--file', chemin, url], { stdio: 'inherit' });

    return chemin;
  } catch {
    console.log('  · pg_dump absent — vidage des données par le pilote.');
  }

  try {
    const tables = (
      await sql`
        SELECT table_name AS nom FROM information_schema.tables
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
        ORDER BY table_name
      `
    ).map((ligne) => ligne.nom);

    const sortie = createWriteStream(chemin, { encoding: 'utf8' });
    sortie.write(`-- Vidage des données, pris par scripts/migrer-sis.mjs le ${horodatage}.\n`);
    sortie.write(
      '-- Les tables se refont depuis db/migrations ; ceci porte les lignes.\n\n'
    );

    for (const table of tables) {
      sortie.write(`COPY ${table} FROM stdin;\n`);

      // `COPY … TO STDOUT` rend le format texte de PostgreSQL, celui que
      // `\copy` et `psql` relisent tels quels — pas un JSON qu'il faudrait
      // ensuite savoir recharger.
      const flux = await sql`COPY ${sql(table)} TO STDOUT`.readable();

      await new Promise((fini, echoue) => {
        flux.on('data', (morceau) => sortie.write(morceau));
        flux.on('end', fini);
        flux.on('error', echoue);
      });

      sortie.write('\\.\n\n');
    }

    await new Promise((fini) => sortie.end(fini));

    return chemin;
  } catch (cause) {
    console.error('  · le vidage a échoué :', cause instanceof Error ? cause.message : cause);

    return undefined;
  }
}

const [{ verrou }] = await sql`SELECT pg_try_advisory_lock(${VERROU}) AS verrou`;

if (!verrou) {
  console.error(
    '\nUne autre migration tient le verrou. On ne passe pas derrière elle : ' +
      'deux migrations simultanées écrivent l’une sur l’autre.'
  );
  await terminer(1);
}

try {
  for (const nom of restantes) {
    const contenu = readFileSync(join(MIGRATIONS, nom), 'utf8');

    console.log(`\n→ ${nom}`);

    // Chaque migration dans **sa** transaction : celle qui échoue se défait
    // seule, et celles qui ont réussi restent inscrites. Une transaction unique
    // pour toutes rendrait un échec tardif indémêlable.
    await sql.begin(async (tx) => {
      await tx.unsafe(contenu);
      await tx`INSERT INTO _migrations (nom) VALUES (${nom})`;
    });

    console.log('  appliquée.');
  }

  console.log('\nToutes les migrations sont passées.');
} finally {
  await sql`SELECT pg_advisory_unlock(${VERROU})`;
}

await terminer(0);