#!/usr/bin/env node
/**
 * **La bascule des rôles des comptes réels (T5.3).**
 *
 * Après la reprise, la base SIS sait qui est qui ; l'annuaire, lui, ne le sait
 * pas encore : ses ~245 comptes portent tous l'étalon nu. Ce script leur donne
 * le rôle que le **métier** dicte, et c'est le métier seul qui dicte —
 * jamais une liste tenue à la main :
 *
 * - une personne qui a des affectations enseigne → `tutor` ;
 * - toute autre personne inscrite → `eleve` ;
 * - la scolarité et la direction → `staff` / `superStaff`, par la
 *   correspondance de `parametres.fonctions`, en base et non dans ce fichier :
 *   nommer quelqu'un ne doit pas demander de modifier un script ;
 * - les comptes **non-personnes** ne sont pas touchés.
 *
 * **Basculement, pas coexistence** : après ce passage, plus aucun compte de
 * personne ne porte le `user` nu.
 *
 * La liste d'exclusion n'est pas la garde principale — le script **part de la
 * liste des personnes**, si bien qu'un compte sans ligne « personne » n'est
 * jamais candidat. L'exclusion n'est là que pour les personnes de service qui
 * auraient malgré tout une fiche.
 *
 *   node scripts/basculer-roles.mjs                dit ce qu'il ferait
 *   node scripts/basculer-roles.mjs --appliquer    bascule
 *
 * Credentials : `STALWART_URL`, `STALWART_USER`, `STALWART_PASSWORD` — ceux de
 * qui exécute, comme partout ailleurs. Aucun compte de service.
 *
 * **Après 0.15, ne plus s'en servir** : les rôles ont le socle pour autorité,
 * et ce script n'écrit que leur copie dans Stalwart, que la réconciliation de
 * la nuit effacerait. Le geste se fait par `scripts/identite-roles.ts`.
 */
/* eslint-disable no-undef -- script node, hors des globales du navigateur */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const postgres = require('postgres');

const appliquer = process.argv.includes('--appliquer');

const url = process.env.SIS_DATABASE_URL;
const stalwart = process.env.STALWART_URL;
const utilisateur = process.env.STALWART_USER;
const motDePasse = process.env.STALWART_PASSWORD;

if (!url || !stalwart || !utilisateur || !motDePasse) {
  console.error('Il manque SIS_DATABASE_URL, STALWART_URL, STALWART_USER ou STALWART_PASSWORD.');
  process.exit(1);
}

/** Les comptes qui ne sont pas des personnes — ils gardent ce qu'ils ont. */
const HORS_BASCULE = new Set(['admin', 'sisadmin', 'recette', 'recette-totp', 'diffuseur']);

const auth = 'Basic ' + Buffer.from(`${utilisateur}:${motDePasse}`).toString('base64');

async function jmap(methodCalls, using = ['urn:ietf:params:jmap:core', 'urn:stalwart:jmap']) {
  const reponse = await fetch(`${stalwart}/jmap/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: auth },
    body: JSON.stringify({ using, methodCalls })
  });

  if (!reponse.ok) throw new Error(`Stalwart a répondu HTTP ${reponse.status}`);

  const data = await reponse.json();
  return data.methodResponses ?? [];
}

const sql = postgres(url, { prepare: false, max: 1 });

try {
  // Les fonctions du centre vivent en base (`parametres.fonctions`), lues ici
  // comme par la poussée depuis l'écran : une seule source, sinon les deux
  // chemins finissent par se contredire sur qui dirige.
  const ligneFonctions = await sql`SELECT valeur FROM parametres WHERE cle = 'fonctions'`;
  const fonctions = new Map(
    Object.entries(ligneFonctions.length > 0 ? JSON.parse(ligneFonctions[0].valeur) : {}).map(
      ([local, role]) => [local.toLowerCase(), role]
    )
  );

  const personnes = await sql`
    SELECT p.email,
           EXISTS (SELECT 1 FROM affectations a WHERE a.personne_id = p.id) AS enseigne
      FROM personnes p
     ORDER BY p.email`;

  const session = await (await fetch(`${stalwart}/jmap/session`, { headers: { Authorization: auth } })).json();
  const accountId = session.primaryAccounts['urn:stalwart:jmap'];

  const reponses = await jmap([
    ['x:Account/query', { accountId }, 'q'],
    [
      'x:Account/get',
      {
        accountId,
        '#ids': { resultOf: 'q', name: 'x:Account/query', path: '/ids' },
        properties: ['@type', 'name', 'roles']
      },
      'g'
    ],
    ['x:Role/get', {}, 'r']
  ]);

  const comptes = reponses.find((r) => r[0] === 'x:Account/get')[1].list ?? [];
  const roles = reponses.find((r) => r[0] === 'x:Role/get')[1].list ?? [];
  const idRole = Object.fromEntries(roles.map((r) => [String(r.description ?? '').trim(), r.id]));

  for (const nom of ['eleve', 'tutor', 'staff', 'superStaff']) {
    if (!idRole[nom]) throw new Error(`Le rôle « ${nom} » n'existe pas dans l'annuaire.`);
  }

  const parNom = new Map(
    comptes.filter((c) => c['@type'] === 'User').map((c) => [String(c.name ?? '').toLowerCase(), c])
  );

  const aFaire = [];
  const sansCompte = [];

  for (const personne of personnes) {
    const local = personne.email.split('@')[0].toLowerCase();

    if (HORS_BASCULE.has(local)) continue;

    const compte = parNom.get(local);
    if (!compte) {
      sansCompte.push(personne.email);
      continue;
    }

    const role = fonctions.get(local) ?? (personne.enseigne ? 'tutor' : 'eleve');

    const porte = compte.roles?.['@type'] === 'Custom' ? Object.keys(compte.roles.roleIds ?? {}) : [];

    // Un compte qui porte déjà exactement ce rôle n'est pas réécrit : une
    // reprise relancée ne doit rien remuer.
    if (porte.length === 1 && porte[0] === idRole[role]) continue;

    aFaire.push({ email: personne.email, id: compte.id, role });
  }

  const parRole = aFaire.reduce((acc, x) => ({ ...acc, [x.role]: (acc[x.role] ?? 0) + 1 }), {});

  console.log(`Personnes en base : ${personnes.length}`);
  console.log(`Comptes à basculer : ${aFaire.length}`, parRole);
  if (sansCompte.length > 0) {
    console.log(`Sans compte dans l'annuaire : ${sansCompte.length}`);
    for (const e of sansCompte.slice(0, 5)) console.log(`  ${e}`);
    if (sansCompte.length > 5) console.log(`  … et ${sansCompte.length - 5} autres`);
  }

  if (!appliquer) {
    console.log('\nRien n’a été écrit. Relancer avec --appliquer.');
    process.exit(0);
  }

  // Par paquets : une seule requête de 229 écritures est un tout-ou-rien qu'un
  // refus sur une ligne ferait perdre en entier.
  let faits = 0;
  const refus = [];

  for (let i = 0; i < aFaire.length; i += 25) {
    const paquet = aFaire.slice(i, i + 25);
    const update = Object.fromEntries(
      paquet.map((x) => [x.id, { roles: { '@type': 'Custom', roleIds: { [idRole[x.role]]: true } } }])
    );

    const r = await jmap([['x:Account/set', { accountId, update }, 's']]);
    const ecrit = r.find((m) => m[0] === 'x:Account/set')?.[1] ?? {};

    faits += Object.keys(ecrit.updated ?? {}).length;
    for (const [id, erreur] of Object.entries(ecrit.notUpdated ?? {})) {
      const cible = paquet.find((x) => x.id === id);
      refus.push(`${cible?.email ?? id} : ${erreur.type ?? 'refus'}`);
    }
  }

  console.log(`\nBasculés : ${faits}/${aFaire.length}`);
  for (const r of refus) console.log(`  refus — ${r}`);
} finally {
  await sql.end();
}
