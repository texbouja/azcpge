#!/usr/bin/env node
/**
 * **L'épreuve de structure de la base SIS.**
 *
 * Elle ne teste pas le métier — ça viendra avec les routes (lot 4) — mais ce
 * que le schéma *garantit* une fois posé, et que cpge tenait déjà :
 *
 * 1. **une liste close d'objets** : les tables attendues existent, et aucune
 *    autre n'a poussé à côté ;
 * 2. **le refus par défaut** : chaque vocabulaire est fermé par un `CHECK`, et
 *    une valeur inventée est rejetée par la base, pas par le code ;
 * 3. **la trace en ajout seul** : `UPDATE` et `DELETE` sur `traces` lèvent ;
 * 4. **les seeds du périmètre 0.02** : le RBAC d'écran, les attributs
 *    préétablis, le fuseau du centre.
 *
 * Les insertions d'épreuve vivent dans une transaction **toujours annulée** :
 * l'épreuve ne laisse aucune ligne derrière elle.
 *
 *   node scripts/verifier-sis.mjs
 *
 * Se lance comme la migration, dans le réseau `socle`, `SIS_DATABASE_URL`
 * pointant sur `sis-db`.
 */
/* eslint-disable no-undef -- node script run outside the app's browser globals */
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const { default: postgres } = await import(
  createRequire(join(RACINE, 'package.json')).resolve('postgres')
);

const url = process.env.SIS_DATABASE_URL;

if (!url) {
  console.error('SIS_DATABASE_URL manque. Voir azcpge.env.');
  process.exit(2);
}

const sql = postgres(url, {
  prepare: false,
  max: 1,
  onnotice: (avis) => console.log(`  · ${avis.message}`)
});

let echecs = 0;

function ok(description, detail = '') {
  console.log(`  ✓ ${description}${detail ? ` (${detail})` : ''}`);
}

function ko(description, detail = '') {
  echecs += 1;
  console.error(`  ✗ ${description}${detail ? ` — ${detail}` : ''}`);
}

/** Les tables du noyau SIS — ce que 0001 pose, et rien d'autre. */
const OBJETS = [
  '_migrations',
  'affectations',
  'attributs_definitions',
  'attributs_valeurs',
  'classes',
  'inscriptions',
  'parametres',
  'personnes',
  'rbac_ecrans',
  'traces',
  'trimestres'
];

try {
  // 1. La liste close d'objets.
  console.log('Liste close d’objets');

  const presentes = (
    await sql`
      SELECT table_name AS nom FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `
  ).map((ligne) => ligne.nom);

  const manquantes = OBJETS.filter((nom) => !presentes.includes(nom));
  const en_trop = presentes.filter((nom) => !OBJETS.includes(nom));

  if (manquantes.length === 0) ok('toutes les tables attendues sont là');
  else ko('tables attendues manquantes', manquantes.join(', '));

  if (en_trop.length === 0) ok('aucune table inattendue');
  else ko('tables inattendues', en_trop.join(', '));

  // 2. Le refus par défaut — chaque CHECK rejette une valeur inventée.
  console.log('\nRefus par défaut (vocabulaires fermés)');

  class Annulation extends Error {}

  await sql
    .begin(async (tx) => {
      await tx`INSERT INTO personnes (id, email, prenom, nom)
               VALUES ('epreuve-structure', 'epreuve@structure.test', 'Épreuve', 'Structure')`;
      await tx`INSERT INTO classes (id, nom, niveau, annee_de_cycle, annee)
               VALUES ('epreuve-classe', 'ÉPREUVE', 'epreuve', 1, 'epreuve')`;

      /**
       * Une épreuve de refus : on tente, on attend une erreur, et le
       * `savepoint` tient la transaction debout après le rejet.
       */
      const refuse = async (description, requete) => {
        try {
          await tx.savepoint(requete);

          ko(description, 'la valeur a été acceptée');
        } catch (cause) {
          ok(description, cause.constraint ?? cause.code ?? '');
        }
      };

      await refuse(
        'statut inconnu',
        (sp) => sp`INSERT INTO personnes (id, email, prenom, nom, statut)
                  VALUES ('e1', 'e1@structure.test', 'A', 'B', 'redoublant')`
      );
      await refuse(
        'état d’invitation inconnu',
        (sp) => sp`INSERT INTO personnes (id, email, prenom, nom, etat_invitation)
                  VALUES ('e2', 'e2@structure.test', 'A', 'B', 'perdue')`
      );
      await refuse(
        'rang de concours inconnu',
        (sp) => sp`INSERT INTO inscriptions (id, personne_id, classe_id, annee, annee_de_cycle, rang_concours)
                  VALUES ('e3', 'epreuve-structure', 'epreuve-classe', 'epreuve', 2, 'redoublement')`
      );
      // Le groupe de TP n'est plus une colonne de l'inscription (0.14) : c'est
      // une cohorte, dont la nature se déclare.
      await refuse(
        'nature de cohorte inconnue',
        (sp) => sp`INSERT INTO cohortes_series (id, annee, nature, libelle, cree_par)
                  VALUES ('e4', 'epreuve', 'kholle', 'Épreuve', 'epreuve')`
      );
      await refuse(
        'type d’attribut inconnu',
        (sp) => sp`INSERT INTO attributs_definitions (id, nom, libelle, type)
                  VALUES ('e5', 'epreuve', 'Épreuve', 'couleur')`
      );
      await refuse(
        'accès d’écran inconnu',
        (sp) => sp`INSERT INTO rbac_ecrans (role, ecran, action, acces)
                  VALUES ('eleve', 'epreuve', 'consulter', 'total')`
      );
      await refuse(
        'genre de trace inconnu',
        (sp) => sp`INSERT INTO traces (id, role, genre, objet)
                  VALUES ('e6', 'eleve', 'supposition', 'epreuve')`
      );

      // 3. La trace en ajout seul.
      console.log('\nTrace en ajout seul');

      await tx`INSERT INTO traces (id, role, genre, objet, detail)
               VALUES ('epreuve-trace', 'admin', 'ecriture', 'epreuve', 'épreuve de structure')`;

      await refuse(
        'tracé : modification refusée',
        (sp) => sp`UPDATE traces SET detail = 'corrigé' WHERE id = 'epreuve-trace'`
      );
      await refuse(
        'trace : suppression refusée',
        (sp) => sp`DELETE FROM traces WHERE id = 'epreuve-trace'`
      );

      throw new Annulation();
    })
    .catch((cause) => {
      if (!(cause instanceof Annulation)) throw cause;
    });

  // 4. L'épreuve ne laisse rien derrière elle.
  console.log('\nL’épreuve n’a rien laissé');

  const [{ total: restes }] = await sql`
    SELECT (
      (SELECT count(*) FROM personnes WHERE id LIKE 'epreuve%')
      + (SELECT count(*) FROM classes WHERE id LIKE 'epreuve%')
      + (SELECT count(*) FROM traces WHERE id LIKE 'epreuve%')
    )::int AS total
  `;

  if (restes === 0) ok('transaction annulée, aucune ligne résiduelle');
  else ko('l’épreuve a laissé des lignes', `${restes} ligne(s)`);

  // 5. Les seeds du périmètre 0.02.
  console.log('\nSeeds du périmètre 0.02');

  const [{ total: rbac }] = await sql`SELECT count(*)::int AS total FROM rbac_ecrans`;
  const [{ total: admin_ecriture }] = await sql`
    SELECT count(*)::int AS total FROM rbac_ecrans
    WHERE role = 'admin' AND acces = 'ecriture'
  `;
  const [{ total: attributs }] = await sql`
    SELECT count(*)::int AS total FROM attributs_definitions
  `;
  const [{ fuseau } = {}] = await sql`
    SELECT valeur AS fuseau FROM parametres WHERE cle = 'fuseau'
  `;

  if (rbac > 0) ok(`RBAC d’écran seedé (${rbac} lignes)`);
  else ko('RBAC d’écran vide');

  if (admin_ecriture === 6) ok('admin a écriture sur les trois écrans, deux actions');
  else ko('admin n’a pas tous les droits dans le RBAC d’écran', `${admin_ecriture}/6`);

  if (attributs === 3) ok('trois attributs préétablis');
  else ko('attributs préétablis incomplets', `${attributs}/3`);

  if (fuseau === 'Africa/Casablanca') ok('fuseau du centre');
  else ko('fuseau du centre absent ou faux', fuseau ?? '—');
} finally {
  await sql.end({ timeout: 5 });
}

if (echecs > 0) {
  console.error(`\n${echecs} vérification(s) en échec.`);
  process.exit(1);
}

console.log('\nÉpreuve de structure : tout est conforme.');