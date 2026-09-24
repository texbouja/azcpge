#!/usr/bin/env node
/**
 * **L'atelier LaTeX porte les couleurs et la carte de connexion du centre**
 * (tex.mpstar.ma, chantier 0.07.1).
 *
 * Overleaf ne règle ni ses couleurs ni sa page de connexion par variables :
 * l'habit se pose en fichiers montés dans le conteneur, l'image reste intacte.
 *
 * **La feuille de couleurs se déduit de l'image, elle ne s'écrit pas.** Toute
 * déclaration des CSS compilées qui porte un vert ou un rouge d'Overleaf — en
 * `#hex`, en `%23hex` (SVG en data-URI) ou en triplet `r,g,b` (`--bs-*-rgb`) —
 * est reprise sous le même sélecteur, la couleur changée :
 *
 *   vert  → bordeaux, la couleur du centre   (marque/couleurs.json)
 *   rouge → teal, « le signal »
 *
 * Les polices suivent le même chemin : Noto Sans et Inter deviennent Fira
 * Sans, DM Mono et Source Code Pro Fira Code — celles du socle, déclarées par
 * son `app/fonts.css`, repris tel quel. L'éditeur tire sa police d'un réglage
 * de l'utilisateur, dont les piles commencent par « Lucida Console, Source
 * Code Pro » (le défaut) ou « Monaco » : Fira Code est aussi déclarée sous ces
 * trois noms, et une police web l'emporte sur une police système du même nom.
 * OpenDyslexic, choix d'accessibilité, reste ce qu'il est.
 *
 * Chaque nuance garde sa clarté relative à la teinte de base de sa gamme :
 * un fond pâle reste pâle, un survol reste plus sombre. Après une montée de
 * version d'Overleaf, rejouer l'outil suffit.
 *
 * Posé dans /opt/atelier/habillage/, que le compose de l'atelier monte :
 *   views/_google_analytics.pug → app/views/_google_analytics.pug  (le <head>)
 *   views/login.pug             → app/views/user/login.pug
 *   stylesheets/                → public/stylesheets/mpstar/
 *   img/                        → public/img/mpstar/
 *
 * À blanc par défaut : produit l'habit dans un dossier temporaire et en rend
 * compte. `--appliquer` le pose et redémarre l'atelier (~30 s).
 *
 *   node scripts/atelier-habillage.mjs [--appliquer]
 */
/* eslint-disable no-undef -- script node, hors des globales du navigateur */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCES = join(RACINE, 'atelier', 'habillage');
const POLICES = join(RACINE, 'public', 'fonts');
const FONTS_CSS = join(RACINE, 'app', 'fonts.css');
const DESTINATION = '/opt/atelier/habillage';
const CONTENEUR = 'atelier';
const FEUILLES = '/overleaf/services/web/public/stylesheets';

const appliquer = process.argv.includes('--appliquer');

const marque = JSON.parse(readFileSync(join(RACINE, 'marque', 'couleurs.json'), 'utf8')).couleurs;
const ACCENTS = { green: marque.bordeaux.valeur, red: marque.teal.valeur };
// La nuance qui porte la teinte de base de chaque gamme d'Overleaf.
const BASES = { legacy: '50', ds: '600' };

const docker = (...args) =>
  execFileSync('sudo', ['-u', 'deploy', '--', 'docker', ...args], { encoding: 'utf8', maxBuffer: 64 << 20 });

// ---- Couleurs ----------------------------------------------------------------

const versRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const versHex = rgb => '#' + rgb.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');

const versHsl = ([r, g, b]) => {
  [r, g, b] = [r / 255, g / 255, b / 255];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
};

/**
 * La nuance `source` de la gamme de base `base`, transposée sur `accent` :
 * mêlée de blanc si la source est plus claire que la base, de noir si elle est
 * plus sombre, dans la proportion où la source s'écarte de sa base. Transposer
 * la saturation rendrait fluo les fonds pâles — le rouge d'Overleaf y est
 * plus saturé que le teal ne le supporte.
 */
const transposer = (source, base, accent) => {
  if (source.toLowerCase() === base.toLowerCase()) return accent;
  const lS = versHsl(versRgb(source))[2];
  const lB = versHsl(versRgb(base))[2];
  const a = versRgb(accent);
  if (lS >= lB) {
    const t = (lS - lB) / (1 - lB);
    return versHex(a.map(v => v + t * (255 - v)));
  }
  return versHex(a.map(v => v * (lS / lB)));
};

// ---- Les CSS de l'image ------------------------------------------------------

const fichiers = docker('exec', CONTENEUR, 'sh', '-c', `ls ${FEUILLES}/*.css ${FEUILLES}/pages/*.css`)
  .split('\n')
  .filter(Boolean);
const css = fichiers.map(f => ({ f, texte: docker('exec', CONTENEUR, 'cat', f) }));
const tout = css.map(c => c.texte).join('\n');

/** hex (minuscule) → hex de la marque, pour les deux gammes d'Overleaf. */
const table = new Map();
const gammes = {};
for (const [gamme, motif] of [
  ['legacy', /--(green|red)-(\d+):\s*(#[0-9a-fA-F]{6})\b/g],
  ['ds', /--ds-color-(green|red)-(\d+):\s*(#[0-9a-fA-F]{6})\b/g],
]) {
  for (const [, teinte, rang, hex] of tout.matchAll(motif)) {
    const cle = `${gamme}/${teinte}`;
    gammes[cle] ??= new Map();
    if (!gammes[cle].has(rang)) gammes[cle].set(rang, hex.toLowerCase());
  }
}
for (const [cle, nuances] of Object.entries(gammes)) {
  const [gamme, teinte] = cle.split('/');
  const base = nuances.get(BASES[gamme]);
  if (!base) throw new Error(`gamme ${cle} : pas de nuance ${BASES[gamme]}`);
  for (const hex of nuances.values()) {
    if (!table.has(hex)) table.set(hex, transposer(hex, base, ACCENTS[teinte]));
  }
}

const hexes = [...table.keys()].map(h => h.slice(1));
const motifHex = new RegExp(`(#|%23)(${hexes.join('|')})(?![0-9a-f])`, 'gi');
const triplets = new Map([...table].map(([de, vers]) => [versRgb(de).join(','), versRgb(vers)]));
const motifTriplet = new RegExp(
  `(?<![\\d.])(${[...triplets.keys()].map(t => t.split(',').join('\\s*[,\\s]\\s*')).join('|')})(?![\\d.])`,
  'g',
);

const recolorer = valeur =>
  valeur
    .replace(motifHex, (_, prefixe, hex) => prefixe + table.get('#' + hex.toLowerCase()).slice(1))
    .replace(motifTriplet, m => {
      const vers = triplets.get(m.split(/\s*[,\s]\s*/).join(','));
      return m.includes(',') ? vers.join(',') : vers.join(' ');
    });

// ---- Polices ------------------------------------------------------------------

const FAMILLES = [
  [/"?\b(Noto Sans|Inter)\b"?(?! Mono)/g, "'Fira Sans'"],
  [/"?\b(DM Mono|Source Code Pro)\b"?/g, "'Fira Code'"],
];
const estPolice = prop => prop === 'font-family' || (prop.startsWith('--') && /font-(family|sans|serif|monospace)/.test(prop));
const repolicer = valeur => FAMILLES.reduce((v, [motif, par]) => v.replace(motif, par), valeur);

/** Une déclaration, rhabillée ; identique si rien ne la concerne. */
const habiller = d => {
  let v = recolorer(d.value);
  if (estPolice(d.prop)) v = repolicer(v);
  return v;
};

/** Même sélecteur, un élément de plus : passe devant les feuilles chargées après. */
const renforcer = selecteur =>
  selecteur
    .split(',')
    .map(s => s.trim())
    .map(s => (/^(:root|html|\[data-bs-theme)/.test(s) ? s : `html ${s}`))
    .join(',');

const sortie = postcss.root();
let regles = 0, declarations = 0, ignorees = 0;
for (const { texte } of css) {
  postcss.parse(texte).walkRules(regle => {
    const chaine = [];
    for (let p = regle.parent; p && p.type === 'atrule'; p = p.parent) chaine.unshift(p);
    if (chaine.some(a => /keyframes$/.test(a.name))) {
      if (regle.nodes.some(d => d.type === 'decl' && habiller(d) !== d.value)) ignorees++;
      return;
    }
    const decls = regle.nodes.filter(d => d.type === 'decl' && habiller(d) !== d.value);
    if (!decls.length) return;
    let hote = sortie;
    for (const a of chaine) {
      const copie = postcss.atRule({ name: a.name, params: a.params });
      hote.append(copie);
      hote = copie;
    }
    hote.append(
      postcss.rule({
        selector: renforcer(regle.selector),
        nodes: decls.map(d => postcss.decl({ prop: d.prop, value: habiller(d), important: d.important })),
      }),
    );
    regles++;
    declarations += decls.length;
  });
}

// Les @font-face du socle, adresses ramenées sous /stylesheets/mpstar/fonts ;
// Fira Code redéclarée sous les noms qui ouvrent les piles de l'éditeur.
const ALIAS_CODE = ['Lucida Console', 'Source Code Pro', 'Monaco'];
const polices = postcss.parse(readFileSync(FONTS_CSS, 'utf8'));
polices.walkDecls('src', d => {
  d.value = d.value.replaceAll('url(/fonts/', 'url(/stylesheets/mpstar/fonts/');
});
polices.walkAtRules('font-face', a => {
  if (a.nodes.some(d => d.prop === 'font-family' && /Fira Code/.test(d.value))) {
    for (const nom of ALIAS_CODE) {
      const alias = a.clone();
      alias.walkDecls('font-family', d => { d.value = `'${nom}'`; });
      polices.append(alias);
    }
  }
});

const entete = `/* Écrit par scripts/atelier-habillage.mjs — ne pas modifier à la main.
 * Couleurs : vert d'Overleaf → ${ACCENTS.green} (bordeaux), rouge → ${ACCENTS.red} (teal).
 * Polices : Fira Sans et Fira Code, celles du socle (app/fonts.css).
 * Déduit de : ${fichiers.map(f => f.replace(FEUILLES + '/', '')).join(', ')} */\n`;
const feuille = entete + polices.toString().replace(/\/\*[\s\S]*?\*\/\s*/, '') + '\n' + sortie.toString().replace(/\n\s*\n/g, '\n') + '\n\n' + readFileSync(join(SOURCES, 'connexion.css'), 'utf8');
const login = readFileSync(join(SOURCES, 'login.pug'), 'utf8');
const version = createHash('sha256').update(feuille).update(login).digest('hex').slice(0, 10);

// ---- L'habit -------------------------------------------------------------------

const habit = mkdtempSync(join(tmpdir(), 'atelier-habillage-'));
for (const d of ['views', 'stylesheets/fonts', 'img']) mkdirSync(join(habit, d), { recursive: true });
writeFileSync(join(habit, 'views', '_google_analytics.pug'), readFileSync(join(SOURCES, 'tete.pug'), 'utf8').replaceAll('__VERSION__', version));
writeFileSync(join(habit, 'views', 'login.pug'), login);
writeFileSync(join(habit, 'stylesheets', 'atelier.css'), feuille);
for (const p of readdirSync(POLICES).filter(f => /^fira-.*\.woff2$/.test(f))) {
  copyFileSync(join(POLICES, p), join(habit, 'stylesheets', 'fonts', p));
}
copyFileSync(join(SOURCES, 'monogramme.png'), join(habit, 'img', 'monogramme.png'));
// Lisible par deploy, qui le recopie.
execFileSync('chmod', ['-R', 'a+rX', habit]);
chmodSync(habit, 0o755);

console.log(`${fichiers.length} feuille(s) lue(s), ${table.size} nuance(s) transposée(s).`);
for (const [cle, nuances] of Object.entries(gammes)) {
  console.log(`  ${cle.padEnd(12)} ${[...nuances].map(([r, h]) => `${r}:${h}→${table.get(h)}`).join(' ')}`);
}
console.log(`${regles} règle(s), ${declarations} déclaration(s) rhabillée(s)${ignorees ? ` ; ${ignorees} @keyframes laissé(s)` : ''}.`);
console.log(`Feuille : ${(feuille.length / 1024).toFixed(0)} Kio, version ${version}.`);

if (!appliquer) {
  console.log(`\nÀ blanc — l'habit est dans ${habit}. --appliquer pour le poser.`);
  process.exit(0);
}

// ---- Poser -------------------------------------------------------------------

execFileSync('sudo', ['-u', 'deploy', '--', 'bash', '-c',
  `set -e; mkdir -p ${DESTINATION}; find ${DESTINATION} -mindepth 1 -delete; cp -r ${habit}/. ${DESTINATION}/`], { stdio: 'inherit' });
execFileSync('rm', ['-rf', habit]);

// Les montages ne se posent qu'une fois, fichiers en place : sans eux, Docker
// créerait des dossiers vides à la place des gabarits.
const montages = JSON.parse(docker('inspect', '-f', '{{json .Mounts}}', CONTENEUR)).map(m => m.Source);
if (!montages.some(s => s.startsWith(DESTINATION))) {
  console.log(`\nPosé dans ${DESTINATION}, mais l'atelier ne le monte pas encore : ajouter les volumes au compose, puis le recréer.`);
  process.exit(0);
}
// Les gabarits se compilent au démarrage : redémarrer, puis attendre la page.
docker('restart', CONTENEUR);
for (let i = 0; i < 60; i++) {
  try {
    const code = execFileSync('curl', ['-s', '-o', '/dev/null', '-w', '%{http_code}', 'http://127.0.0.1:3100/login'], { encoding: 'utf8' });
    if (code === '200') {
      console.log(`\nPosé dans ${DESTINATION}, atelier redémarré — /login répond.`);
      process.exit(0);
    }
  } catch { /* pas encore */ }
  execFileSync('sleep', ['2']);
}
console.error('\nL\'atelier ne répond pas après 2 minutes.');
process.exit(1);
