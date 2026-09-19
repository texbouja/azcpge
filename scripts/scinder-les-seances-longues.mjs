#!/usr/bin/env node
/**
 * **Une séance dure deux heures.**
 *
 * **Règle du centre, arbitrée par Sadik le 19 sept. :** « l'unité temporelle
 * d'une séance est de deux heures. Quand une séance semble en occuper quatre
 * dans une même matière, c'est qu'il s'agit en fait de deux séances. »
 *
 * La raison est l'appel, et elle est décisive : **un élève peut être absent à
 * 8 h et présent à 10 h**. Une séance de quatre heures ne sait pas le dire —
 * elle force une seule réponse là où le centre en constate deux.
 *
 * Huit règles héritées de cpgesis portaient 8 h – 12 h. Ce script les scinde
 * en deux règles de deux heures et régénère leurs séances.
 *
 * **L'histoire ne se scinde pas.** Deux séances de quatre heures portent déjà
 * un appel : elles ont eu lieu ainsi, et les couper inventerait deux feuilles
 * là où une seule a été signée. Elles survivent, détachées — et les séances
 * neuves qui tomberaient sur leur date ne sont pas posées, pour ne pas
 * doubler ce jour-là.
 *
 *   node scripts/scinder-les-seances-longues.mjs                dit ce qu'il ferait
 *   node scripts/scinder-les-seances-longues.mjs --appliquer    le fait
 */
/* eslint-disable no-undef -- script node, hors des globales du navigateur */
import postgres from 'postgres';
import { engendrerLesOccurrences } from '../lib/sis/recurrence.ts';

const url = process.env.SIS_DATABASE_URL;

if (!url) {
  console.error('SIS_DATABASE_URL manque.');
  process.exit(1);
}

const appliquer = process.argv.includes('--appliquer');
const sql = postgres(url, { onnotice: () => {} });

/** Une heure murale ne passe jamais telle quelle par le pilote (journal 0.03). */
const mural = (jour, heure) => sql`(${jour} || ' ' || ${heure})::timestamp`;

try {
  const longues = await sql`
    SELECT r.*, c.nom AS classe, m.nom AS matiere,
           (SELECT count(*)::int FROM seances s WHERE s.regle_id = r.id) AS seances
    FROM regles_seance r
    JOIN classes c ON c.id = r.classe_id
    JOIN matieres m ON m.id = r.matiere_id
    WHERE (substring(r.heure_fin, 1, 2)::int - substring(r.heure_debut, 1, 2)::int) >= 4
    ORDER BY c.nom, r.heure_debut`;

  if (longues.length === 0) {
    console.log('Aucune règle de plus de deux heures. Rien à scindre.');
  } else {
    console.log(`${longues.length} règle(s) à scinder :\n`);

    for (const r of longues) {
      const milieu = `${String(Number(r.heure_debut.slice(0, 2)) + 2).padStart(2, '0')}:${r.heure_debut.slice(3)}`;
      console.log(
        `  ${r.classe.padEnd(6)} ${r.matiere.padEnd(16)} ${r.heure_debut}–${r.heure_fin}` +
          `  →  ${r.heure_debut}–${milieu} et ${milieu}–${r.heure_fin}   (${r.seances} séances)`
      );
    }

    if (!appliquer) {
      console.log('\nRien n’a été écrit. Relancer avec --appliquer pour que ça parte.');
    } else {
      let posees = 0;
      let gardees = 0;

      await sql.begin(async (tx) => {
        for (const r of longues) {
          const milieu = `${String(Number(r.heure_debut.slice(0, 2)) + 2).padStart(2, '0')}:${r.heure_debut.slice(3)}`;

          // Ce qui a servi survit, détaché : on le laisse, et on évitera sa date.
          const survivantes = await tx`
            SELECT to_char(debut, 'YYYY-MM-DD') AS jour FROM seances
            WHERE regle_id = ${r.id} AND (appel_le IS NOT NULL OR detachee)`;
          const evitees = new Set(survivantes.map((s) => s.jour));
          gardees += survivantes.length;

          await tx`DELETE FROM seances WHERE regle_id = ${r.id} AND appel_le IS NULL AND NOT detachee`;
          await tx`UPDATE seances SET regle_id = NULL, detachee = true WHERE regle_id = ${r.id}`;
          await tx`DELETE FROM regles_seance WHERE id = ${r.id}`;

          for (const [debut, fin] of [
            [r.heure_debut, milieu],
            [milieu, r.heure_fin]
          ]) {
            const [{ id }] = await tx`
              INSERT INTO regles_seance (id, annee, classe_id, groupe_id, type, matiere_id, salle, debut_le, heure_debut, heure_fin, rrule, exdates)
              VALUES (gen_random_uuid()::text, ${r.annee}, ${r.classe_id}, ${r.groupe_id}, ${r.type}, ${r.matiere_id},
                      ${r.salle}, ${r.debut_le}, ${debut}, ${fin}, ${r.rrule}, ${r.exdates})
              RETURNING id`;

            const occurrences = engendrerLesOccurrences({
              debutLe: typeof r.debut_le === 'string' ? r.debut_le : r.debut_le.toISOString().slice(0, 10),
              heureDebut: debut,
              heureFin: fin,
              rrule: r.rrule,
              exdates: r.exdates
            });

            for (const o of occurrences) {
              // La date d'une séance conservée ne se redouble pas.
              if (evitees.has(o.debut.slice(0, 10))) continue;

              await tx`
                INSERT INTO seances (id, type, annee, classe_id, groupe_id, matiere_id, debut, fin, salle, regle_id)
                VALUES (gen_random_uuid()::text, ${r.type}, ${r.annee}, ${r.classe_id}, ${r.groupe_id}, ${r.matiere_id},
                        ${mural(o.debut.slice(0, 10), o.debut.slice(11, 16))},
                        ${mural(o.fin.slice(0, 10), o.fin.slice(11, 16))}, ${r.salle}, ${id})`;
              posees += 1;
            }
          }
        }
      });

      console.log(`\n${posees} séance(s) posée(s), ${gardees} conservée(s) telle(s) quelle(s).`);
    }
  }
} finally {
  await sql.end({ timeout: 5 });
}
