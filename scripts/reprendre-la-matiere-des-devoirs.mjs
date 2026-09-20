#!/usr/bin/env node
/**
 * **La matière des devoirs déjà programmés.**
 *
 * Les 49 DS de l'année ont été posés dans l'agenda avant que le devoir ait une
 * entrée à lui (chantier 0.04, lot 1). Leur matière n'est allée que dans
 * l'**intitulé** — « DS Maths — MPSI » —, c'est-à-dire nulle part : une chaîne
 * d'affichage n'est pas une donnée, et personne ne peut la calculer.
 *
 * **Ce script la remet d'où elle vient** : le tableau du planning, qui la
 * porte semaine par semaine (`planning-du-centre.mjs`). Il ne lit **jamais**
 * les intitulés — les relire reviendrait à faire du balisage la source, et
 * c'est exactement la faute qu'on répare.
 *
 * Il l'écrit sur la **période**, puisque c'est l'événement qui porte sa
 * matière.
 *
 * **Ce qu'il ne devine pas** : « SI-Info » et « Langues » nomment chacun deux
 * matières du centre sans dire laquelle. Ces DS restent sans matière, et la
 * publication les refusera jusqu'à ce que le staff tranche sur l'événement.
 * Un script qui choisirait à sa place poserait une règle qu'aucune donnée ne
 * soutient.
 *
 *   node scripts/reprendre-la-matiere-des-devoirs.mjs                à blanc
 *   node scripts/reprendre-la-matiere-des-devoirs.mjs --appliquer    l'écrit
 */
/* eslint-disable no-undef -- script node, hors des globales du navigateur */
import postgres from 'postgres';
import { ANNEE, devoirsDuPlanning, PLANNINGS } from './planning-du-centre.mjs';

const url = process.env.SIS_DATABASE_URL;

if (!url) {
  console.error('SIS_DATABASE_URL manque.');
  process.exit(1);
}

const appliquer = process.argv.includes('--appliquer');

const sql = postgres(url, { onnotice: () => {} });

try {
  const matieres = new Map((await sql`SELECT id, nom FROM matieres`).map((m) => [m.id, m.nom]));
  const classes = new Map((await sql`SELECT id, nom FROM classes`).map((c) => [c.nom, c.id]));

  /** Ce que le planning dit : une ligne par DS, avec sa date et sa matière. */
  const voulus = [];

  for (const planning of PLANNINGS) {
    const ids = planning.classes.map((n) => classes.get(n)).sort();

    for (const ds of devoirsDuPlanning(planning)) {
      voulus.push({ ...ds, pour: planning.nom, classes: ids });
    }
  }

  const periodes = await sql`
    SELECT p.id, p.libelle, p.matiere_id, p.debut_le::text AS jour,
           array_agg(pc.classe_id ORDER BY pc.classe_id) AS classes
      FROM periodes p
      JOIN periodes_classes pc ON pc.periode_id = p.id
     WHERE p.type = 'devoir' AND p.annee = ${ANNEE}
     GROUP BY p.id, p.libelle, p.matiere_id, p.debut_le
  `;

  const dejaLa = new Map(periodes.map((p) => [p.id, p.matiere_id]));

  const aPoser = [];
  const sansMatiere = [];
  const introuvables = [];

  for (const voulu of voulus) {
    // **L'appariement se fait sur la date et les classes**, jamais sur le
    // libellé : c'est ce qui rend la reprise rejouable si un intitulé change.
    const periode = periodes.find(
      (p) => p.jour === voulu.jour && p.classes.join(',') === voulu.classes.join(',')
    );

    if (!periode) {
      introuvables.push(voulu);
      continue;
    }
    if (!voulu.matiereId) {
      sansMatiere.push({ ...voulu, libelle: periode.libelle });
      continue;
    }
    if (dejaLa.get(periode.id) === voulu.matiereId) continue;

    aPoser.push({ periodeId: periode.id, libelle: periode.libelle, ...voulu });
  }

  console.log(`${periodes.length} devoir(s) dans l’agenda, ${voulus.length} dans le planning.\n`);

  for (const a of aPoser) {
    console.log(`  ${a.jour}  ${a.libelle.padEnd(22)} → ${matieres.get(a.matiereId)}`);
  }

  if (sansMatiere.length > 0) {
    console.log(`\n${sansMatiere.length} sans matière connue — laissés tels quels :`);
    for (const s of sansMatiere) console.log(`  ${s.jour}  ${s.libelle} (« ${s.nom} »)`);
  }

  if (introuvables.length > 0) {
    console.log(`\n${introuvables.length} du planning sans période correspondante :`);
    for (const i of introuvables) console.log(`  ${i.jour}  ${i.pour} — ${i.nom}`);
  }

  if (!appliquer) {
    console.log('\nRien n’a été écrit. Relancer avec --appliquer pour que ça parte.');
    process.exit(0);
  }

  await sql.begin(async (tx) => {
    for (const a of aPoser) {
      await tx`UPDATE periodes SET matiere_id = ${a.matiereId} WHERE id = ${a.periodeId}`;
    }
  });

  const [{ total }] = await sql`
    SELECT count(*)::int AS total FROM periodes WHERE type = 'devoir' AND matiere_id IS NOT NULL
  `;
  console.log(`\n${aPoser.length} posée(s). ${total} devoir(s) avec leur matière.`);
} finally {
  await sql.end();
}
