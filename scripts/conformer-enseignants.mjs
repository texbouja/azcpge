#!/usr/bin/env node
/**
 * **Les enseignants reçoivent le mot qui leur manquait.**
 *
 * Jusqu'au chantier 0.02.2, le vocabulaire des statuts ne connaissait que
 * `candidat`, `eleve` et `ancien` : les 36 enseignants du centre étaient donc
 * rangés en « candidat », ce qui les faisait tomber dans la grille des
 * inscriptions. Le métier connaissait la distinction — ils portent les
 * affectations (classe × matière), les élèves aucune — mais la base ne savait
 * pas la dire.
 *
 * **Le critère est le métier, pas une liste de noms** : enseigne qui a au
 * moins une affectation. Une liste écrite à la main vieillirait dès la
 * première embauche.
 *
 * À blanc par défaut. `--appliquer` pour écrire.
 *
 *   SIS_DATABASE_URL=… node scripts/conformer-enseignants.mjs
 *   SIS_DATABASE_URL=… node scripts/conformer-enseignants.mjs --appliquer
 */
/* eslint-disable no-undef -- script node, hors des globales du navigateur */
import postgres from 'postgres';

const url = process.env.SIS_DATABASE_URL;

if (!url) {
  console.error('SIS_DATABASE_URL manque.');
  process.exit(1);
}

const appliquer = process.argv.includes('--appliquer');
const sql = postgres(url, { onnotice: () => {} });

try {
  const candidats = await sql`
    SELECT p.id, p.nom, p.prenom, p.statut, count(a.id)::int AS affectations
    FROM personnes p
    JOIN affectations a ON a.personne_id = p.id
    WHERE p.statut <> 'enseignant'
    GROUP BY p.id, p.nom, p.prenom, p.statut
    ORDER BY p.nom, p.prenom
  `;

  // Le contraire se vérifie aussi : un « enseignant » sans affectation serait
  // le signe que le critère a bougé sous nos pieds.
  const orphelins = await sql`
    SELECT p.id, p.nom, p.prenom
    FROM personnes p
    LEFT JOIN affectations a ON a.personne_id = p.id
    WHERE p.statut = 'enseignant' AND a.id IS NULL
  `;

  console.log(`${candidats.length} personne(s) enseignent sans porter le statut :\n`);
  for (const p of candidats) {
    console.log(`  ${p.nom.padEnd(22)} ${p.prenom.padEnd(16)} ${p.statut} → enseignant   (${p.affectations} affectation(s))`);
  }

  if (orphelins.length > 0) {
    console.log(`\n⚠ ${orphelins.length} porte(nt) le statut sans aucune affectation :`);
    for (const p of orphelins) console.log(`  ${p.nom} ${p.prenom}`);
    console.log('  (laissés tels quels — le script ne retire jamais un statut)');
  }

  if (!appliquer) {
    console.log('\nRien n’a été écrit. Relancer avec --appliquer pour que ça parte.');
  } else if (candidats.length > 0) {
    const [{ count }] = await sql`
      WITH enseignants AS (SELECT DISTINCT personne_id FROM affectations)
      UPDATE personnes SET statut = 'enseignant'
      WHERE id IN (SELECT personne_id FROM enseignants) AND statut <> 'enseignant'
      RETURNING 1
    `.then((lignes) => [{ count: lignes.length }]);

    console.log(`\n${count} ligne(s) conformée(s).`);
  } else {
    console.log('\nRien à conformer.');
  }
} finally {
  await sql.end({ timeout: 5 });
}
