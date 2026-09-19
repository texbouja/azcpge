#!/usr/bin/env node
/**
 * **La reprise du non-temporel de cpgesis.**
 *
 * Le dump de l'ancien système est la mémoire du centre : 229 personnes, leurs
 * inscriptions, les classes, les affectations qui donnent sa portée à un
 * enseignant, et les trois trimestres. Ce script les fait entrer dans la base
 * SIS, et **rien d'autre** : le temporel (séances, règles, périodes) reste au
 * dump, les traces appartiennent à cpgesis, et le `sub` du courtier n'a plus
 * d'objet.
 *
 * Les mêmes gardes que la migration, pour les mêmes raisons :
 *
 * 1. **une étape nommée** — sans `--appliquer`, le script dit ce qu'il ferait ;
 * 2. **rien ne s'écrase** — chaque insertion est `ON CONFLICT DO NOTHING`, si
 *    bien qu'une reprise relancée ne double rien et ne détruit rien ;
 * 3. **tout ou rien** — une seule transaction : un dump à moitié repris serait
 *    pire qu'un dump non repris.
 *
 *   node scripts/reprendre-cpge.mjs                  dit ce qu'il reprendrait
 *   node scripts/reprendre-cpge.mjs --appliquer      reprend
 *   node scripts/reprendre-cpge.mjs --dump=/chemin/x.sql
 *
 * Se lance dans le réseau `socle`, `SIS_DATABASE_URL` pointant sur `sis-db`.
 */
/* eslint-disable no-undef -- script node, hors des globales du navigateur */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const postgres = require('postgres');

const DUMP_PAR_DEFAUT =
  '/opt/cpge/.build/sauvegardes/avant-migration-2026-09-15T20-16-06-364Z.sql';

const args = process.argv.slice(2);
const appliquer = args.includes('--appliquer');
const dump = (args.find((a) => a.startsWith('--dump=')) ?? '').slice('--dump='.length) || DUMP_PAR_DEFAUT;

const url = process.env.SIS_DATABASE_URL;
if (!url) {
  console.error('SIS_DATABASE_URL manque — la base SIS n’est pas déclarée.');
  process.exit(1);
}

/**
 * Le dump est un `pg_dump --data-only` : des blocs `COPY <table> FROM stdin;`
 * terminés par `\.`, en colonnes séparées par des tabulations. Les `COPY` n'y
 * nomment pas leurs colonnes — **l'ordre vient des migrations de cpgesis**, pas
 * d'une supposition, et il est déclaré ci-dessous.
 */
function lireBloc(texte, table) {
  const lignes = texte.split('\n');
  const debut = lignes.findIndex((l) => l.startsWith(`COPY ${table} `));

  if (debut === -1) return [];

  const out = [];
  for (let i = debut + 1; lignes[i] !== '\\.'; i++) out.push(lignes[i].split('\t'));
  return out;
}

/** `\N` est le NULL de `COPY` ; une chaîne vide est une vraie chaîne vide. */
const val = (v) => (v === '\\N' || v === undefined ? null : v);

const COLONNES = {
  // id, email, mail_secondaire, prenom, nom, sub, statut, etat_invitation,
  // invitee_le, entree_le, cree_le — `sub` est celui du courtier, écarté.
  personnes: (r) => ({
    id: val(r[0]),
    email: val(r[1])?.toLowerCase(),
    mail_secondaire: val(r[2]),
    prenom: val(r[3]),
    nom: val(r[4]),
    statut: val(r[6]),
    etat_invitation: val(r[7]),
    invitee_le: val(r[8]),
    entree_le: val(r[9]),
    cree_le: val(r[10])
  }),
  classes: (r) => ({
    id: val(r[0]),
    nom: val(r[1]),
    niveau: val(r[2]),
    annee_de_cycle: Number(val(r[3])),
    annee: val(r[4])
  }),
  // `groupe_tp` a été ajouté par un ALTER : il est donc en dernière position.
  inscriptions: (r) => ({
    id: val(r[0]),
    personne_id: val(r[1]),
    classe_id: val(r[2]),
    annee: val(r[3]),
    annee_de_cycle: Number(val(r[4])),
    rang_concours: val(r[5]),
    groupe_tp: val(r[6])
  }),
  affectations: (r) => ({
    id: val(r[0]),
    personne_id: val(r[1]),
    classe_id: val(r[2]),
    matiere: val(r[3]),
    annee: val(r[4])
  }),
  trimestres: (r) => ({
    id: val(r[0]),
    annee: val(r[1]),
    rang: Number(val(r[2])),
    debut: val(r[3]),
    fin: val(r[4])
  })
};

// L'ordre compte : une inscription référence une personne et une classe.
const ORDRE = ['personnes', 'classes', 'inscriptions', 'affectations', 'trimestres'];

const texte = readFileSync(dump, 'utf8');
const lots = Object.fromEntries(
  ORDRE.map((t) => [t, lireBloc(texte, t).map(COLONNES[t])])
);

console.log(`Dump : ${dump}`);
for (const t of ORDRE) console.log(`  ${t.padEnd(14)} ${lots[t].length}`);

if (!appliquer) {
  console.log('\nRien n’a été écrit. Relancer avec --appliquer.');
  process.exit(0);
}

const sql = postgres(url, { prepare: false, max: 1 });

try {
  await sql.begin(async (tx) => {
    for (const t of ORDRE) {
      if (lots[t].length === 0) continue;
      // `DO NOTHING` plutôt qu'un `UPDATE` : la reprise pose ce qui manque,
      // elle n'écrase jamais ce que le SIS a pu corriger depuis.
      await tx`INSERT INTO ${tx(t)} ${tx(lots[t])} ON CONFLICT DO NOTHING`;
    }
  });

  const compte = async (t) => (await sql`SELECT count(*)::int AS n FROM ${sql(t)}`)[0].n;
  console.log('\nRepris. État de la base :');
  for (const t of ORDRE) console.log(`  ${t.padEnd(14)} ${await compte(t)}`);
} finally {
  await sql.end();
}
