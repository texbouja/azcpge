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
 * **L'exception SI-Info.** Le planning écrit « SI-Info » là où le centre fait
 * alterner Sciences de l'ingénieur et Informatique. La règle (Sadik,
 * 20 sept.) : **alternance, en commençant par la SI**. Elle se compte par
 * planning — MPSI et MP ont chacun leur suite de DS, et rien ne les lie.
 *
 *   node scripts/reprendre-la-matiere-des-devoirs.mjs                à blanc
 *   node scripts/reprendre-la-matiere-des-devoirs.mjs --appliquer    l'écrit
 */
/* eslint-disable no-undef -- script node, hors des globales du navigateur */
import postgres from 'postgres';
import { ANNEE, jourDe, PLANNINGS, SAMEDI, VENDREDI } from './planning-du-centre.mjs';

const url = process.env.SIS_DATABASE_URL;

if (!url) {
  console.error('SIS_DATABASE_URL manque.');
  process.exit(1);
}

const appliquer = process.argv.includes('--appliquer');

/**
 * Du nom qu'écrit le planning à l'identifiant du centre.
 *
 * `SI-Info` n'y est pas : il ne désigne pas une matière mais une alternance,
 * et se résout plus bas, dans l'ordre des dates.
 */
const MATIERES = {
  Maths: 'mathematiques',
  Français: 'francais',
  Physique: 'physique',
  Chimie: 'chimie'
};

/** L'alternance, dans l'ordre où elle se déroule. */
const ALTERNANCE_SI_INFO = ['sciences_de_l_ingenieur', 'informatique'];

const sql = postgres(url, { onnotice: () => {} });

try {
  const matieres = new Map((await sql`SELECT id, nom FROM matieres`).map((m) => [m.id, m.nom]));
  const classes = new Map((await sql`SELECT id, nom FROM classes`).map((c) => [c.nom, c.id]));

  /** Ce que le planning dit : une ligne par DS, avec sa date et sa matière. */
  const voulus = [];

  for (const planning of PLANNINGS) {
    const ids = planning.classes.map((n) => classes.get(n)).sort();

    const siens = [
      ...Object.entries(planning.devoirs).map(([s, m]) => ({ jour: jourDe(Number(s), SAMEDI), nom: m })),
      ...Object.entries(planning.devoirsVendredi ?? {}).map(([s, m]) => ({
        jour: jourDe(Number(s), VENDREDI),
        nom: m
      }))
    ].sort((a, b) => a.jour.localeCompare(b.jour));

    // L'alternance se compte sur la suite des SI-Info de **ce** planning.
    let rang = 0;

    for (const ds of siens) {
      let matiereId = MATIERES[ds.nom] ?? null;

      if (ds.nom === 'SI-Info') {
        matiereId = ALTERNANCE_SI_INFO[rang % ALTERNANCE_SI_INFO.length];
        rang += 1;
      }

      voulus.push({ ...ds, pour: planning.nom, classes: ids, matiereId });
    }
  }

  const periodes = await sql`
    SELECT p.id, p.libelle, p.debut_le::text AS jour,
           array_agg(pc.classe_id ORDER BY pc.classe_id) AS classes
      FROM periodes p
      JOIN periodes_classes pc ON pc.periode_id = p.id
     WHERE p.type = 'devoir' AND p.annee = ${ANNEE}
     GROUP BY p.id, p.libelle, p.debut_le
  `;

  const dejaLa = new Map(
    (await sql`SELECT periode_id, matiere_id FROM devoirs`).map((d) => [d.periode_id, d.matiere_id])
  );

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

  let nes = 0;
  let corriges = 0;

  await sql.begin(async (tx) => {
    for (const a of aPoser) {
      if (dejaLa.has(a.periodeId)) {
        await tx`UPDATE devoirs SET matiere_id = ${a.matiereId} WHERE periode_id = ${a.periodeId}`;
        corriges += 1;
      } else {
        // Le barème reste vide : il se décide avec le sujet, pas avec la date.
        await tx`
          INSERT INTO devoirs (id, periode_id, matiere_id, coefficient)
          VALUES (${crypto.randomUUID()}, ${a.periodeId}, ${a.matiereId}, 1)
        `;
        nes += 1;
      }
    }
  });

  const [{ total }] = await sql`SELECT count(*)::int AS total FROM devoirs`;
  console.log(`\n${nes} née(s), ${corriges} corrigée(s). ${total} devoir(s) en base.`);
} finally {
  await sql.end();
}
