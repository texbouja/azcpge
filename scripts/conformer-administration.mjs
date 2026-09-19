#!/usr/bin/env node
/**
 * **L'administration reçoit le mot qui lui manquait.**
 *
 * Suite directe de `conformer-enseignants.mjs` : celui-ci a conformé 33 des
 * 36 personnes rangées à tort en « candidat ». Les trois autres n'ont aucune
 * affectation parce qu'elles **administrent** — elles n'enseignent pas.
 *
 * **Le critère est la fonction enregistrée**, pas une liste de noms : est de
 * l'administration qui tient une fonction dans `parametres.fonctions` sans
 * porter d'affectation. Une liste écrite à la main vieillirait dès la
 * première nomination.
 *
 * À blanc par défaut. `--appliquer` pour écrire.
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
  const [parametre] = await sql`SELECT valeur FROM parametres WHERE cle = 'fonctions'`;
  const fonctions = parametre ? JSON.parse(parametre.valeur) : {};
  const parties = Object.keys(fonctions);

  if (parties.length === 0) {
    console.log('Aucune fonction enregistrée — rien à conformer.');
  } else {
    const vises = await sql`
      SELECT p.id, p.nom, p.prenom, p.email, p.statut, split_part(p.email, '@', 1) AS locale
      FROM personnes p
      LEFT JOIN affectations a ON a.personne_id = p.id
      WHERE split_part(lower(p.email), '@', 1) = ANY(${parties})
        AND a.id IS NULL
        AND p.statut <> 'administration'
      GROUP BY p.id, p.nom, p.prenom, p.email, p.statut
      ORDER BY p.nom
    `;

    console.log(`${vises.length} personne(s) administrent sans porter le statut :\n`);
    for (const p of vises) {
      console.log(`  ${p.nom.padEnd(12)} ${p.prenom.padEnd(10)} ${p.statut} → administration   (${fonctions[p.locale]})`);
    }

    if (!appliquer) {
      console.log('\nRien n’a été écrit. Relancer avec --appliquer pour que ça parte.');
    } else if (vises.length > 0) {
      const ids = vises.map((p) => p.id);
      const touchees = await sql`UPDATE personnes SET statut = 'administration' WHERE id = ANY(${ids}) RETURNING 1`;
      console.log(`\n${touchees.length} ligne(s) conformée(s).`);
    } else {
      console.log('\nRien à conformer.');
    }
  }
} finally {
  await sql.end({ timeout: 5 });
}
