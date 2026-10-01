#!/usr/bin/env node
/**
 * **Le rappel du cahier de textes** — chantier 0.25, lot 5.
 *
 * Le soir, chaque professeur qui a tenu des séances de cours ou de TP restées
 * sans entrée reçoit **un** courrier qui les nomme (Sadik, 1ᵉʳ oct.). Une fois
 * par séance : la marque `cahier_rappels` s'en charge.
 *
 * Même chemin que le rappel d'appel (0.04.2) : un courrier, parce que c'est le
 * seul porteur de notification du socle ; une **identité de service**, parce
 * qu'un rappel automatique n'a personne derrière lui.
 *
 *   SIS_DATABASE_URL=… RAPPEL_ADRESSE=… RAPPEL_MOT_DE_PASSE=… \
 *     npx tsx scripts/rappeler-le-cahier.mjs [--pour-de-vrai]
 *
 * **Sans `--pour-de-vrai`, il n'envoie rien** et dit ce qu'il aurait fait.
 */
/* eslint-disable no-undef -- script node, hors globals navigateur de l'app */
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const requis = createRequire(join(RACINE, 'package.json'));
const { default: postgres } = await import(requis.resolve('postgres'));

const url = process.env.SIS_DATABASE_URL;
const adresse = process.env.RAPPEL_ADRESSE;
const motDePasse = process.env.RAPPEL_MOT_DE_PASSE;
const serveur = process.env.JMAP_SERVER_URL ?? 'https://mail.mpstar.ma';
const origine = process.env.AZCPGE_ORIGINE ?? 'https://az.mpstar.ma';
const pourDeVrai = process.argv.includes('--pour-de-vrai');

/** L'heure murale du rappel, le soir. */
const HEURE = process.env.RAPPEL_CAHIER_HEURE ?? '19:00';

for (const [nom, v] of [
  ['SIS_DATABASE_URL', url],
  ['RAPPEL_ADRESSE', adresse],
  ['RAPPEL_MOT_DE_PASSE', motDePasse]
]) {
  if (!v) {
    console.error(`${nom} manque.`);
    process.exit(2);
  }
}

const sql = postgres(url, { prepare: false, max: 1 });

/** La décision est pure et éprouvée ailleurs (`lib/lms/cahier-rappel.ts`). */
const { rappelsDuSoir, courrierDuSoir } = await import(join(RACINE, 'lib/lms/cahier-rappel.ts'));

try {
  const [config] = await sql`SELECT valeur FROM parametres WHERE cle = 'fuseau'`;
  const fuseau = config?.valeur;
  if (!fuseau) {
    console.error('Le fuseau du centre n’est pas configuré. Rien ne se calcule sans lui.');
    process.exit(2);
  }

  const maintenant = new Date();
  const { jourDuCentre } = await import(join(RACINE, 'lib/sis/horloge.ts'));
  const aujourdhui = jourDuCentre(maintenant, fuseau);

  /**
   * Les séances de cours et de TP **du jour du centre** : le jour se borne
   * en heures murales, celles que la base porte. Le destinataire, c'est le
   * professeur du cours : un remplacement n'y change rien (Sadik, 1ᵉʳ oct.).
   */
  const lignes = await sql`
    SELECT s.id,
           to_char(s.debut, 'YYYY-MM-DD HH24:MI:SS') AS debut,
           to_char(s.fin, 'YYYY-MM-DD HH24:MI:SS')   AS fin,
           c.nom                                     AS classe,
           m.nom                                     AS matiere,
           (e.seance_id IS NOT NULL)                 AS "aUneEntree",
           r.envoye_le                               AS "rappelLe",
           p.email                                   AS "destinataireEmail"
      FROM seances s
      JOIN classes c ON c.id = s.classe_id
      LEFT JOIN matieres m ON m.id = s.matiere_id
      LEFT JOIN affectations a
             ON a.classe_id = s.classe_id AND a.matiere_id = s.matiere_id AND a.annee = s.annee
      LEFT JOIN personnes p ON p.id = a.personne_id
      LEFT JOIN cahier_entrees e ON e.seance_id = s.id
      LEFT JOIN cahier_rappels r ON r.seance_id = s.id
     WHERE s.type IN ('cours', 'tp')
       AND s.debut >= ${`${aujourdhui} 00:00:00`}::timestamp
       AND s.debut < ${`${aujourdhui} 00:00:00`}::timestamp + interval '1 day'
  `;

  const { parDestinataire, ecartees, heureVenue } = rappelsDuSoir(lignes, { fuseau, maintenant, heure: HEURE });
  const nombre = parDestinataire.reduce((n, d) => n + d.seances.length, 0);
  console.log(`${lignes.length} séance(s) aujourd’hui — ${nombre} sans entrée, ${parDestinataire.length} professeur(s) à rappeler.`);
  for (const motif of new Set(ecartees.map((e) => e.motif))) {
    console.log(`  · ${ecartees.filter((e) => e.motif === motif).length} écartée(s) : ${motif}`);
  }
  if (!heureVenue) console.log(`  · avant ${HEURE} : rien ne part.`);
  if (parDestinataire.length === 0) process.exit(0);

  const lien = `${origine}/lms`;
  if (!pourDeVrai) {
    for (const d of parDestinataire) console.log(`  → ${d.email} : ${courrierDuSoir(d.seances, lien).sujet}`);
    console.log('\nRien n’a été envoyé. Relancer avec --pour-de-vrai.');
    process.exit(0);
  }

  const { expedierCourrier } = await import(join(RACINE, 'lib/sis/courrier.ts'));
  const creds = {
    serverUrl: serveur,
    authHeader: `Basic ${Buffer.from(`${adresse}:${motDePasse}`).toString('base64')}`,
    username: adresse,
    hasSessionCookie: false,
    slot: 0,
    trusted: true
  };

  let partis = 0;
  for (const d of parDestinataire) {
    try {
      await expedierCourrier(creds, { destinataire: d.email, ...courrierDuSoir(d.seances, lien), lien: '/lms' });
      // La marque se pose après l'envoi, jamais avant : poser d'abord ferait
      // taire un rappel qui n'est jamais parti.
      for (const s of d.seances) {
        await sql`INSERT INTO cahier_rappels (seance_id, envoye_le) VALUES (${s.id}, now()) ON CONFLICT DO NOTHING`;
      }
      await sql`
        INSERT INTO traces (id, sujet_id, role, genre, objet, objet_id, detail)
        VALUES (gen_random_uuid()::text, ${adresse}, 'service', 'ecriture',
                'rappel_cahier', ${d.seances[0].id}, ${`${d.seances.length} séance(s) → ${d.email}`})
      `;
      partis += 1;
      console.log(`  ✓ ${d.email} — ${d.seances.length} séance(s)`);
    } catch (erreur) {
      // Une boîte pleine ne prive pas de rappel les professeurs qui suivent.
      console.error(`  ✗ ${d.email} : ${erreur?.message ?? erreur}`);
    }
  }
  console.log(`\n${partis} rappel(s) parti(s).`);
} finally {
  await sql.end({ timeout: 5 });
}
