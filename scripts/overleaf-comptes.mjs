#!/usr/bin/env node
/**
 * **Les professeurs ont leur compte dans Overleaf** (tex.mpstar.ma).
 *
 * Overleaf porte sa propre authentification (chantier 0.07) : il ne demande
 * rien à Stalwart pour faire entrer. Stalwart ne sert qu'à dire **qui** entre —
 * les comptes qui portent le rôle `tutor`. Rejouable : ce qui est en place ne
 * bouge pas.
 *
 * Le mot de passe initial d'un compte qui n'en a pas vient :
 *  1. de `/opt/secrets/comptes/` s'il y est — c'est celui de Stalwart ;
 *  2. sinon du trousseau `/opt/secrets/overleaf/`, tiré au hasard la première
 *     fois et écrit **avant** d'être posé, pour qu'il ne se perde jamais.
 *
 * Une entrée du trousseau qui n'ouvre plus le compte — le professeur a choisi
 * le sien — est détruite (`shred`) : une version périmée ne protège personne.
 * Un compte d'Overleaf qui n'est plus `tutor` est signalé, jamais supprimé :
 * ses projets partiraient avec lui (plan 0.07 § 8).
 *
 * Aucun mot de passe ne s'affiche : ils passent de fichier à conteneur par
 * l'entrée standard de `docker exec`.
 *
 * À blanc par défaut. `--appliquer` pour écrire. Sous `ubuntu`, qui seul lit
 * les secrets ; le conteneur se joint par `sudo -u deploy`.
 *
 *   set -a; . /opt/secrets/exploitation.env; set +a
 *   export STALWART_URL=https://mail.mpstar.ma STALWART_USER=admin@mpstar.ma \
 *          STALWART_PASSWORD="$STALWART_ADMIN_PASSWORD"
 *   node scripts/overleaf-comptes.mjs [--appliquer]
 */
/* eslint-disable no-undef -- script node, hors des globales du navigateur */
import { execFileSync } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const CLI = '/opt/mail/bin/stalwart-cli-x86_64-unknown-linux-gnu/stalwart-cli';
const COMPTES = '/opt/secrets/comptes';
const TROUSSEAU = '/opt/secrets/overleaf';
const CONTENEUR = 'overleaf';
// L'administrateur d'Overleaf, sur son compte de professeur (plan 0.07 § 4).
const ADMIN = 'boujaida.sadik@mpstar.ma';
// Les comptes d'épreuve portent le rôle pour être éprouvés, pas pour entrer.
const EPREUVE = /^recette-/;

const appliquer = process.argv.includes('--appliquer');

for (const v of ['STALWART_URL', 'STALWART_USER', 'STALWART_PASSWORD']) {
  if (!process.env[v]) {
    console.error(`${v} manque (voir l'en-tête du script).`);
    process.exit(1);
  }
}

/** Le fichier d'un compte, au nom de `comptes/` : `nom.prenom-mpstar.txt`. */
const fichier = (dossier, email) => {
  const [local, domaine] = email.split('@');
  return join(dossier, `${local}-${domaine.split('.')[0]}.txt`);
};

const lire = chemin => readFileSync(chemin, 'utf8').replace(/\r?\n$/, '');

/** Sans caractère ambigu à la lecture ni hors de ce qu'Overleaf accepte. */
const tirer = () => {
  const alphabet = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 16 }, () => alphabet[randomInt(alphabet.length)]).join('');
};

/** « M. EL IBRAQUI Rachid » → nom en capitales, prénom ensuite. */
const nommer = description => {
  const mots = (description ?? '').replace(/^(M\.|Mme|Mlle)\s+/, '').split(/\s+/).filter(Boolean);
  const nom = mots.filter(m => /\p{L}/u.test(m) && m === m.toUpperCase());
  const prenom = mots.filter(m => !nom.includes(m));
  return { nom: nom.join(' '), prenom: prenom.join(' ') };
};

// ---- Stalwart : qui porte `tutor` -----------------------------------------

const stalwart = (...args) =>
  execFileSync(CLI, [...args, '--json'], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean)
    .map(l => JSON.parse(l));

const role = stalwart('query', 'Role', '--fields', 'description').find(r => r.description === 'tutor');
if (!role) {
  console.error('Aucun rôle `tutor` dans Stalwart.');
  process.exit(1);
}

const tuteurs = stalwart('query', 'Account', '--fields', '@type,emailAddress,description,roles')
  .filter(a => a['@type'] === 'User')
  .filter(a => Object.keys(a.roles?.roleIds ?? {}).includes(role.id))
  .filter(a => !EPREUVE.test(a.emailAddress))
  .map(a => ({ email: a.emailAddress.toLowerCase(), ...nommer(a.description) }))
  .sort((a, b) => a.email.localeCompare(b.email));

// ---- Overleaf : ce qui s'exécute dans le conteneur ------------------------

// Le code d'Overleaf lui-même : il valide le mot de passe et le hache comme à
// l'écran. Sa sortie de journal se mêle à stdout, d'où la ligne marquée.
const DEDANS = `
const web = '/overleaf/services/web/app/src';
let texte = '';
for await (const morceau of process.stdin) texte += morceau;
const entree = JSON.parse(texte);
const { db } = await import(web + '/infrastructure/mongodb.mjs');
const { default: Inscription } = await import(web + '/Features/User/UserRegistrationHandler.mjs');
const { default: Authentification } = await import(web + '/Features/Authentication/AuthenticationManager.mjs');
const sortie = { comptes: [], poses: [], verifies: [] };
for (const c of entree.poser ?? []) {
  try {
    const u = await db.users.findOne({ email: c.email });
    if (!u) {
      // analyticsId exigé par UserCreator : l'écran le tire de la session,
      // registerNewUserAndSendActivationEmail le tire au hasard — idem ici.
      await Inscription.promises.registerNewUser({ email: c.email, first_name: c.prenom, last_name: c.nom, password: c.motDePasse, analyticsId: crypto.randomUUID() });
      sortie.poses.push({ email: c.email, etat: 'créé' });
    } else if (!u.hashedPassword) {
      await Authentification.promises.setUserPassword(u, c.motDePasse);
      sortie.poses.push({ email: c.email, etat: 'mot de passe posé' });
    } else sortie.poses.push({ email: c.email, etat: 'déjà en place' });
  } catch (e) {
    sortie.poses.push({ email: c.email, etat: 'refusé', code: e.info?.code ?? e.message });
  }
}
if (entree.admin) await db.users.updateOne({ email: entree.admin }, { $set: { isAdmin: true } });
for (const v of entree.verifier ?? []) {
  const { match } = await Authentification.promises._checkUserPassword({ email: v.email }, v.motDePasse);
  sortie.verifies.push({ email: v.email, ouvre: match === true });
}
for (const u of await db.users.find({}, { projection: { email: 1, hashedPassword: 1, isAdmin: 1 } }).toArray())
  sortie.comptes.push({ email: u.email, motDePasse: Boolean(u.hashedPassword), admin: Boolean(u.isAdmin) });
console.log('@@overleaf ' + JSON.stringify(sortie));
process.exit(0);
`;

const overleaf = entree => {
  const brut = execFileSync(
    'sudo',
    ['-u', 'deploy', '--', 'docker', 'exec', '-i', '-w', '/overleaf/services/web', CONTENEUR,
      'node', '--input-type=module', '-e', DEDANS],
    { input: JSON.stringify(entree), encoding: 'utf8', maxBuffer: 16 << 20 },
  );
  const ligne = brut.split('\n').find(l => l.startsWith('@@overleaf '));
  if (!ligne) throw new Error("Overleaf n'a rien rendu");
  return JSON.parse(ligne.slice('@@overleaf '.length));
};

// ---- Ce qu'il y a à faire --------------------------------------------------

const avant = new Map(overleaf({}).comptes.map(c => [c.email, c]));

const aPoser = [];
const aVerifier = [];
for (const t of tuteurs) {
  const present = avant.get(t.email);
  const trousseau = fichier(TROUSSEAU, t.email);
  if (present?.motDePasse) {
    if (existsSync(trousseau)) aVerifier.push({ email: t.email, motDePasse: lire(trousseau) });
    continue;
  }
  const stalwartClair = fichier(COMPTES, t.email);
  if (existsSync(stalwartClair)) aPoser.push({ ...t, source: 'Stalwart', chemin: stalwartClair });
  else if (existsSync(trousseau)) aPoser.push({ ...t, source: 'trousseau', chemin: trousseau });
  else aPoser.push({ ...t, source: 'trousseau, neuf', chemin: trousseau, neuf: true });
}

const tutorSet = new Set(tuteurs.map(t => t.email));
const departs = [...avant.keys()].filter(e => !tutorSet.has(e)).sort();

console.log(`${tuteurs.length} tutor dans Stalwart, ${avant.size} compte(s) dans Overleaf.\n`);
console.log(`${aPoser.length} mot(s) de passe à poser :`);
for (const p of aPoser) console.log(`  ${p.email.padEnd(36)} ${avant.has(p.email) ? 'existe' : 'à créer'}   ${p.source}`);

if (!appliquer) {
  const { verifies } = overleaf({ verifier: aVerifier });
  const perimes = verifies.filter(v => !v.ouvre);
  console.log(`\n${perimes.length} entrée(s) de trousseau périmée(s) à détruire${perimes.length ? ' :' : '.'}`);
  for (const v of perimes) console.log(`  ${v.email}`);
  console.log(`\n${departs.length} compte(s) dans Overleaf hors du rôle tutor${departs.length ? ' :' : '.'}`);
  for (const e of departs) console.log(`  ${e}`);
  console.log('\nÀ blanc. --appliquer pour écrire.');
  process.exit(0);
}

// ---- Écrire -----------------------------------------------------------------

mkdirSync(TROUSSEAU, { recursive: true, mode: 0o700 });
for (const p of aPoser.filter(p => p.neuf)) {
  // `wx` : jamais écraser une entrée qu'on n'a pas lue.
  writeFileSync(p.chemin, `${tirer()}\n`, { mode: 0o600, flag: 'wx' });
}

const { poses, verifies, comptes } = overleaf({
  poser: aPoser.map(({ email, nom, prenom, chemin }) => ({ email, nom, prenom, motDePasse: lire(chemin) })),
  verifier: aVerifier,
  admin: ADMIN,
});

console.log('');
for (const p of poses) console.log(`  ${p.email.padEnd(36)} ${p.etat}${p.code ? ` (${p.code})` : ''}`);

// Un mot de passe neuf qu'Overleaf a refusé n'a jamais rien ouvert.
for (const p of poses.filter(p => p.etat === 'refusé')) {
  const a = aPoser.find(x => x.email === p.email);
  if (a?.neuf) execFileSync('shred', ['-u', a.chemin]);
}

const perimes = verifies.filter(v => !v.ouvre);
for (const v of perimes) execFileSync('shred', ['-u', fichier(TROUSSEAU, v.email)]);
console.log(`\n${perimes.length} entrée(s) de trousseau périmée(s) détruite(s)${perimes.length ? ' :' : '.'}`);
for (const v of perimes) console.log(`  ${v.email}`);

const orphelins = readdirSync(TROUSSEAU).filter(f => !tuteurs.some(t => fichier(TROUSSEAU, t.email).endsWith(`/${f}`)));
if (orphelins.length) console.log(`\n⚠ trousseau, hors du rôle tutor : ${orphelins.join(', ')}`);

console.log(`\n${departs.length} compte(s) dans Overleaf hors du rôle tutor${departs.length ? ' :' : '.'}`);
for (const e of departs) console.log(`  ${e}`);

const admins = comptes.filter(c => c.admin).map(c => c.email);
console.log(`\nAdministrateur(s) : ${admins.join(', ')}`);
