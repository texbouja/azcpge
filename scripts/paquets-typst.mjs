#!/usr/bin/env node
/**
 * **Les paquets Typst du catalogue, recopiés dans le dépôt** (chantier 0.22).
 *
 *   node scripts/paquets-typst.mjs ajouter cmarker:0.1.10 [mitex:0.2.7 …]
 *   node scripts/paquets-typst.mjs verifier
 *
 * `ajouter` télécharge l'archive publiée, la range sous
 * `typst/paquets/preview/<nom>/<version>/` et inscrit son empreinte au verrou
 * (`typst/paquets/verrou.json`). **Les dépendances suivent** : chaque
 * `@preview/…` importé par le paquet est recopié à son tour. Un paquet qui
 * exige un Typst plus récent que le binaire épinglé est refusé.
 *
 * `verifier` retélécharge chaque archive du verrou et compare l'empreinte,
 * puis le contenu recopié : rien n'a bougé à la main.
 *
 * **Le réseau ne sert qu'ici**, au poste, une fois. À la composition, Typst
 * trouve le paquet dans `TYPST_PACKAGE_PATH` et ne sort jamais (voir
 * `typst/LISEZMOI.md`).
 */
/* eslint-disable no-undef -- script node, hors globals navigateur */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAQUETS = join(RACINE, 'typst/paquets');
const VERROU = join(PAQUETS, 'verrou.json');
const CATALOGUE = 'https://packages.typst.org/preview';
const IMPORT = /@preview\/([a-z0-9][a-z0-9-]*):(\d+\.\d+\.\d+)/g;

const lireVerrou = () => (existsSync(VERROU) ? JSON.parse(readFileSync(VERROU, 'utf8')) : {});
const ecrireVerrou = (v) =>
  writeFileSync(VERROU, JSON.stringify(Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))), null, 2) + '\n');

const version = (s) => s.split('.').map(Number);
const plusRecente = (a, b) => {
  const [x, y] = [version(a), version(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
};

/** La version du Typst épinglé : celui de l'image, sinon celui du poste. */
function typstEpingle() {
  const fichier = join(RACINE, '.build/typst.version');
  const texte = existsSync(fichier) ? readFileSync(fichier, 'utf8') : execFileSync('typst', ['--version'], { encoding: 'utf8' });
  const m = /typst (\d+\.\d+\.\d+)/.exec(texte);
  if (!m) throw new Error(`Version de Typst illisible : ${texte.trim()}`);
  return m[1];
}

async function telecharger(nom, ver) {
  const url = `${CATALOGUE}/${nom}-${ver}.tar.gz`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${nom}:${ver} — ${r.status} sur ${url}`);
  const octets = Buffer.from(await r.arrayBuffer());
  return { url, octets, sha256: createHash('sha256').update(octets).digest('hex') };
}

function extraire(octets, dossier) {
  mkdirSync(dossier, { recursive: true });
  execFileSync('tar', ['-xzf', '-', '-C', dossier], { input: octets });
}

function fichiers(dossier, base = dossier) {
  return readdirSync(dossier).flatMap((n) => {
    const p = join(dossier, n);
    return statSync(p).isDirectory() ? fichiers(p, base) : [p.slice(base.length + 1)];
  });
}

/** Les `@preview/…` qu'un paquet importe lui-même. */
function importsDe(dossier) {
  const trouves = new Set();
  for (const f of fichiers(dossier).filter((f) => f.endsWith('.typ'))) {
    for (const m of readFileSync(join(dossier, f), 'utf8').matchAll(IMPORT)) trouves.add(`${m[1]}:${m[2]}`);
  }
  return [...trouves];
}

function champ(toml, cle) {
  return new RegExp(`^${cle}\\s*=\\s*"([^"]*)"`, 'm').exec(toml)?.[1] ?? null;
}

async function ajouter(specs) {
  const verrou = lireVerrou();
  const epingle = typstEpingle();
  const file = [...specs];
  const vus = new Set();
  while (file.length) {
    const spec = file.shift();
    const [nom, ver] = spec.split(':');
    if (!nom || !/^\d+\.\d+\.\d+$/.test(ver ?? '')) throw new Error(`Forme attendue nom:version, reçu « ${spec} »`);
    const cle = `preview/${nom}/${ver}`;
    if (vus.has(cle)) continue;
    vus.add(cle);

    const dossier = join(PAQUETS, cle);
    if (verrou[cle] && existsSync(dossier)) {
      console.log(`= ${cle} déjà là`);
    } else {
      const { url, octets, sha256 } = await telecharger(nom, ver);
      rmSync(dossier, { recursive: true, force: true });
      extraire(octets, dossier);
      const toml = readFileSync(join(dossier, 'typst.toml'), 'utf8');
      const compilateur = champ(toml, 'compiler');
      if (compilateur && plusRecente(compilateur, epingle)) {
        rmSync(dossier, { recursive: true, force: true });
        throw new Error(`${cle} exige Typst ${compilateur}, l'image porte ${epingle}`);
      }
      verrou[cle] = { source: url, sha256, licence: champ(toml, 'license'), compilateur };
      console.log(`+ ${cle} (${verrou[cle].licence ?? 'licence non dite'})`);
    }
    for (const dep of importsDe(dossier)) file.push(dep);
  }
  ecrireVerrou(verrou);
}

async function verifier() {
  const verrou = lireVerrou();
  let ecarts = 0;
  for (const [cle, { sha256 }] of Object.entries(verrou)) {
    const [, nom, ver] = cle.split('/');
    const t = await telecharger(nom, ver);
    const temoin = mkdtempSync(join(tmpdir(), 'paquet-'));
    try {
      extraire(t.octets, temoin);
      const archive = t.sha256 === sha256;
      let contenu = true;
      try {
        execFileSync('diff', ['-r', '-q', temoin, join(PAQUETS, cle)], { stdio: 'pipe' });
      } catch {
        contenu = false;
      }
      if (!archive || !contenu) ecarts++;
      console.log(`${archive && contenu ? 'OK ' : 'ÉCART'} ${cle}${archive ? '' : ' — archive publiée changée'}${contenu ? '' : ' — contenu recopié modifié'}`);
    } finally {
      rmSync(temoin, { recursive: true, force: true });
    }
  }
  if (ecarts) process.exit(1);
}

const [commande, ...args] = process.argv.slice(2);
if (commande === 'ajouter' && args.length) await ajouter(args);
else if (commande === 'verifier') await verifier();
else {
  console.error('usage : paquets-typst.mjs ajouter nom:version […] | verifier');
  process.exit(2);
}
