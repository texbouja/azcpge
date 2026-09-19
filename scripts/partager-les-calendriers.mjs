#!/usr/bin/env node
/**
 * **Les calendriers de classe s'ouvrent à ceux qui tiennent le temps.**
 *
 * Le rôle `staff` — dont `superStaff` hérite — porte depuis le premier jour
 * tous les droits JMAP du calendrier : créer, modifier, détruire un
 * événement, et même gérer les ACL. Ce n'est pas ce qui manquait.
 *
 * **Ce qui manquait est la portée.** Dans Stalwart, un droit s'exerce
 * *à l'intérieur d'un compte qu'on atteint*, et un compte ne s'atteint que
 * par appartenance ou par partage. Najia, `superStaff`, munie de tous les
 * droits de calendrier, se voyait répondre `forbidden — You do not have
 * access to account j` sur le calendrier de MPSI1. Un droit n'est pas une
 * adresse.
 *
 * Ce script pose donc le partage, une fois, classe par classe : le calendrier
 * du groupe `mpsi1@` s'ouvre en écriture à chaque compte portant `staff` ou
 * `superStaff`. **Le partage suit le rôle**, il ne suit pas une liste de noms
 * écrite à la main — qui vieillirait à la première nomination.
 *
 * **L'appartenance au groupe a été écartée.** Elle aurait donné la portée
 * sans rien poser, mais entrer dans le groupe d'une classe, c'est recevoir
 * son courrier : un effet sur le module courrier pour un besoin de
 * calendrier.
 *
 * À relancer quand la direction pédagogique change. Tant que le partage
 * manque, la publication se refuse en le disant (`calendrier_non_partage`) —
 * jamais en silence.
 *
 * Il s'authentifie sous **sisadmin@**, l'administration applicative, seule à
 * atteindre les comptes de groupe. Le mot de passe se lit dans
 * `/opt/secrets/comptes/sisadmin-mpstar.txt`.
 *
 *   node scripts/partager-les-calendriers.mjs              dit ce qu'il ferait
 *   node scripts/partager-les-calendriers.mjs --appliquer  le fait
 */
/* eslint-disable no-undef -- script node, hors des globales du navigateur */
import { readFileSync } from 'node:fs';

const SERVEUR = process.env.STALWART_URL ?? 'https://mail.mpstar.ma';
const SECRET = process.env.SISADMIN_SECRET ?? '/opt/secrets/comptes/sisadmin-mpstar.txt';
const ROLES_DU_TEMPS = ['staff', 'superStaff'];

/**
 * Les droits posés. `mayWriteAll` et non `mayWriteOwn` : l'emploi du temps
 * d'une classe appartient au centre, pas à celui qui l'a publié. Avec
 * `mayWriteOwn`, le départ d'une directrice aurait figé le calendrier de neuf
 * classes jusqu'à ce qu'un administrateur y revienne.
 *
 * `mayShare` et `mayDelete` restent fermés : ouvrir le calendrier à d'autres,
 * ou le supprimer, n'est pas un geste de scolarité.
 */
const DROITS = {
  mayReadFreeBusy: true,
  mayReadItems: true,
  mayWriteAll: true,
  mayWriteOwn: true,
  mayUpdatePrivate: true,
  mayRSVP: true,
  mayShare: false,
  mayDelete: false
};

const appliquer = process.argv.includes('--appliquer');
const motDePasse = readFileSync(SECRET, 'utf8').trim();
const entete = 'Basic ' + Buffer.from(`sisadmin@mpstar.ma:${motDePasse}`).toString('base64');

const GESTION = ['urn:ietf:params:jmap:core', 'urn:stalwart:jmap'];
const CALENDRIERS = ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:calendars'];

async function jmap(using, methodCalls) {
  const reponse = await fetch(`${SERVEUR}/jmap`, {
    method: 'POST',
    headers: { Authorization: entete, 'Content-Type': 'application/json' },
    body: JSON.stringify({ using, methodCalls })
  });

  if (!reponse.ok) throw new Error(`Stalwart a répondu HTTP ${reponse.status}.`);

  const corps = await reponse.json();

  if (!corps.methodResponses) throw new Error(`Requête refusée : ${JSON.stringify(corps).slice(0, 200)}`);

  return corps.methodResponses;
}

const tire = (reponses, methode) => reponses.find((r) => r[0] === methode)?.[1];

try {
  const session = await (await fetch(`${SERVEUR}/jmap/session`, { headers: { Authorization: entete } })).json();
  const compte = session.primaryAccounts['urn:stalwart:jmap'];

  const etat = await jmap(GESTION, [
    ['x:Role/get', {}, 'r'],
    ['x:Account/query', { accountId: compte }, 'q'],
    [
      'x:Account/get',
      {
        accountId: compte,
        '#ids': { resultOf: 'q', name: 'x:Account/query', path: '/ids' },
        properties: ['@type', 'name', 'description', 'roles']
      },
      'g'
    ]
  ]);

  const roles = tire(etat, 'x:Role/get')?.list ?? [];
  const comptes = tire(etat, 'x:Account/get')?.list ?? [];

  const idsDuTemps = new Set(
    roles.filter((r) => ROLES_DU_TEMPS.includes(r.description?.trim())).map((r) => r.id)
  );

  if (idsDuTemps.size !== ROLES_DU_TEMPS.length) {
    throw new Error(`Les rôles ${ROLES_DU_TEMPS.join(', ')} ne sont pas tous dans l'annuaire.`);
  }

  const responsables = comptes.filter(
    (c) => c['@type'] === 'User' && Object.keys(c.roles?.roleIds ?? {}).some((id) => idsDuTemps.has(id))
  );

  const groupes = comptes.filter((c) => c['@type'] === 'Group');

  if (responsables.length === 0) throw new Error('Aucun compte ne porte staff ou superStaff.');

  console.log(`${responsables.length} responsable(s) du temps :`);
  for (const r of responsables) console.log(`  ${r.name.padEnd(24)} ${r.description ?? ''}`);
  console.log(`\n${groupes.length} groupe(s) de classe :\n`);

  const partage = Object.fromEntries(responsables.map((r) => [r.id, DROITS]));
  let touches = 0;

  for (const groupe of groupes) {
    let calendriers;

    try {
      const lu = await jmap(CALENDRIERS, [
        ['Calendar/get', { accountId: groupe.id, ids: null, properties: ['id', 'name', 'shareWith'] }, 'c']
      ]);
      calendriers = tire(lu, 'Calendar/get')?.list ?? [];
    } catch (erreur) {
      console.log(`  ${groupe.name.padEnd(10)} — injoignable : ${erreur.message}`);
      continue;
    }

    if (calendriers.length === 0) {
      console.log(`  ${groupe.name.padEnd(10)} — aucun calendrier`);
      continue;
    }

    for (const calendrier of calendriers) {
      const deja = calendrier.shareWith ?? {};
      const manquants = responsables.filter((r) => !deja[r.id]?.mayWriteAll);

      if (manquants.length === 0) {
        console.log(`  ${groupe.name.padEnd(10)} — déjà partagé aux ${responsables.length}`);
        continue;
      }

      console.log(
        `  ${groupe.name.padEnd(10)} — à ouvrir à ${manquants.length} : ${manquants.map((r) => r.name).join(', ')}`
      );

      if (!appliquer) continue;

      // Le partage se repose **entier** : il porte exactement les
      // responsables du moment, ce qui retire du même geste celui qui ne
      // l'est plus. Un partage qui ne sait qu'ajouter accumule les partants.
      const pose = await jmap(CALENDRIERS, [
        ['Calendar/set', { accountId: groupe.id, update: { [calendrier.id]: { shareWith: partage } } }, 's']
      ]);

      const refus = Object.values(tire(pose, 'Calendar/set')?.notUpdated ?? {})[0];

      if (refus) {
        console.log(`    refusé : ${refus.type} — ${refus.description ?? ''}`);
        continue;
      }

      touches += 1;
    }
  }

  if (!appliquer) {
    console.log('\nRien n’a été posé. Relancer avec --appliquer pour que ça parte.');
  } else {
    console.log(`\n${touches} calendrier(s) ouvert(s).`);
  }
} catch (erreur) {
  console.error(erreur.message);
  process.exit(1);
}
