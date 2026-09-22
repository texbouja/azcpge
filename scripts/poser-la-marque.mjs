#!/usr/bin/env node
/**
 * **Pose les couleurs du centre là où elles doivent être.**
 *
 * `marque/couleurs.json` est la source ; ce script en écrit les dérivés. La
 * logique vit dans `lib/marque.ts` — `scripts/` est hors du contexte de
 * construction, et une épreuve qui importerait d'ici ferait échouer le build.
 *
 *   npx tsx scripts/poser-la-marque.mjs             écrit les dérivés
 *   npx tsx scripts/poser-la-marque.mjs --verifier  n'écrit rien, dit si ça a dérivé
 *
 * **`tsx` et non `node`** : le script importe un module de l'application.
 */
/* eslint-disable no-undef -- script node, hors globals navigateur */
import { readFileSync, writeFileSync } from 'node:fs';
import {
  cheminCss,
  cheminTypst,
  composerCss,
  composerTypst,
  lireLaMarque,
  racineDuDepot
} from '../lib/marque.ts';

const racine = racineDuDepot();
const verifier = process.argv.includes('--verifier');
const marque = lireLaMarque();

let derive = false;

for (const [chemin, attendu] of [
  [cheminCss(racine), composerCss(marque)],
  [cheminTypst(racine), composerTypst(marque)]
]) {
  let actuel = null;
  try {
    actuel = readFileSync(chemin, 'utf8');
  } catch {
    actuel = null;
  }

  if (actuel === attendu) continue;

  derive = true;
  const court = chemin.replace(racine, '.');

  if (verifier) {
    console.error(`✗ ${court} a dérivé de marque/couleurs.json`);
  } else {
    writeFileSync(chemin, attendu);
    console.log(`  écrit ${court}`);
  }
}

if (verifier && derive) {
  console.error('\nLancer : npx tsx scripts/poser-la-marque.mjs');
  process.exit(1);
}

if (!derive) console.log('  rien à faire — les dérivés correspondent.');
