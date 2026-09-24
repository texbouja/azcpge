/**
 * **Poser l'arborescence du compte `lms` (chantier 0.20, lot 5).**
 *
 * Les racines `professeurs` et `communs`, le dossier de chaque professeur de
 * l'année partagé à lui seul, les espaces communs partagés à leur groupe.
 * Idempotent : à relancer à la rentrée, et quand un professeur arrive — ce que
 * l'administration fait aussi depuis le LMS.
 *
 *   npx tsx scripts/poser-l-arborescence-lms.ts
 *
 * Environnement : `SIS_DATABASE_URL`, `STALWART_URL`, `STALWART_USER`,
 * `STALWART_PASSWORD` — ceux de qui exécute. Aucun compte de service.
 */
import { baseSis } from '@/db/client';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { poserLArborescence, trouverLeCompteLms } from '@/lib/lms/arborescence';

const DOMAINE = 'mpstar.ma';
const { STALWART_URL, STALWART_USER, STALWART_PASSWORD } = process.env;

if (!process.env.SIS_DATABASE_URL || !STALWART_URL || !STALWART_USER || !STALWART_PASSWORD) {
  console.error('Il manque SIS_DATABASE_URL, STALWART_URL, STALWART_USER ou STALWART_PASSWORD.');
  process.exit(1);
}

const creds: StalwartCredentials = {
  serverUrl: STALWART_URL.replace(/\/+$/, ''),
  authHeader: 'Basic ' + Buffer.from(`${STALWART_USER}:${STALWART_PASSWORD}`).toString('base64'),
  username: STALWART_USER,
  hasSessionCookie: false,
  slot: 0,
  trusted: true
};

async function main() {
  const base = baseSis();
  const { fuseau } = await lireLaConfiguration(base);
  const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));
  const lmsId = await trouverLeCompteLms(creds, DOMAINE);
  if (!lmsId) throw new Error('Le compte lms manque — scripts/poser-les-groupes-lms.ts d’abord.');

  const r = await poserLArborescence(creds, base, lmsId, DOMAINE, annee);
  console.log(`Année ${annee} — compte lms ${lmsId}.`);
  console.log(`${r.professeurs} professeurs, ${r.espaces} espaces communs.`);
  console.log(`Créés (${r.crees.length}) : ${r.crees.join(', ') || 'aucun'}`);
  if (r.inconnues.length) console.log(`Sans compte ni groupe (${r.inconnues.length}) : ${r.inconnues.join(', ')}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
