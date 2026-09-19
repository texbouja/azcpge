#!/usr/bin/env node
/**
 * **Le planning annuel du centre, posé dans l'agenda.**
 *
 * Source : `PLANNING ANNUEL_MPSI_2627.pdf` et `PLANNING ANNUEL_MP_2627.pdf`,
 * fournis par Sadik le 19 sept. 2026. Les deux tableaux numérotent les
 * semaines à partir du **lundi 24 août 2026** ; tout le reste s'en déduit, et
 * la déduction a été vérifiée contre les dates écrites du PDF (semaine 9 =
 * lundi 19 octobre 2026, semaine 46 = lundi 5 juillet 2027).
 *
 * **Ce que ce script pose** : les vacances, les semaines de concentration et
 * les devoirs surveillés. **Ce qu'il ne pose pas** : les jours fériés, dont
 * le PDF ne laisse pas déduire le quantième avec certitude, et les concours
 * blancs et conseils de classe, que Sadik n'a pas demandés.
 *
 * **Tout naît planifié.** L'intégration est un acte — faire descendre ces
 * périodes dans les emplois du temps fait sonner deux cents téléphones, et
 * cela se décide.
 *
 *   node scripts/poser-le-planning.mjs                dit ce qu'il poserait
 *   node scripts/poser-le-planning.mjs --appliquer    le pose
 */
/* eslint-disable no-undef -- script node, hors des globales du navigateur */
import postgres from 'postgres';

const url = process.env.SIS_DATABASE_URL;

if (!url) {
  console.error('SIS_DATABASE_URL manque.');
  process.exit(1);
}

const appliquer = process.argv.includes('--appliquer');
const ANNEE = '2026-2027';
/** Le lundi de la semaine 1, d'où tout se compte. */
const SEMAINE_1 = '2026-08-24';

/** Le jour décalé, en arithmétique de calendrier — aucun instant. */
function jourDecale(jour, jours) {
  const [a, m, q] = jour.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, q + jours)).toISOString().slice(0, 10);
}

const lundiDe = (semaine) => jourDecale(SEMAINE_1, 7 * (semaine - 1));
const jourDe = (semaine, rang) => jourDecale(lundiDe(semaine), rang);
const SAMEDI = 5;
const VENDREDI = 4;

/**
 * **Les deux plannings.** MPSI et MP ne partagent ni leurs vacances ni leurs
 * devoirs : le tableau de chacun fait foi pour ses classes.
 */
const PLANNINGS = [
  {
    nom: 'MPSI',
    classes: ['MPSI1', 'MPSI2', 'MPSI3', 'MPSI4'],
    vacances: [9, 16, 23, 31, 38, 46],
    concentrations: [13, 27, 43],
    // Samedi, 8 h – 12 h : la règle du centre (Sadik).
    devoirs: {
      3: 'Maths', 4: 'Français', 5: 'Physique', 6: 'SI-Info', 7: 'Maths', 8: 'Physique',
      11: 'Maths', 12: 'Français', 13: 'SI-Info', 14: 'Physique',
      17: 'Maths', 18: 'Français', 19: 'Physique', 20: 'SI-Info', 21: 'Maths', 22: 'Français',
      24: 'Physique', 25: 'Langues', 26: 'Chimie',
      32: 'Maths', 33: 'Français', 34: 'Physique', 35: 'SI-Info', 36: 'Maths', 37: 'Français',
      39: 'Physique', 40: 'Langues', 41: 'Chimie'
    },
    // Deux devoirs que le planning place un **vendredi** : leur samedi est
    // déjà pris par un autre. Suivre la règle du samedi les ferait entrer en
    // collision, et le PDF fait foi sur ce point-là.
    devoirsVendredi: { 8: 'Chimie', 13: 'Chimie' }
  },
  {
    nom: 'MP',
    classes: ['MP*', 'MP1', 'MP2'],
    vacances: [9, 16, 23],
    concentrations: [13, 27],
    devoirs: {
      3: 'Maths', 4: 'Français', 5: 'Physique', 6: 'SI-Info', 7: 'Maths', 8: 'Physique',
      11: 'Maths', 12: 'Physique',
      17: 'Maths', 18: 'Français', 19: 'Physique', 20: 'SI-Info', 21: 'Maths', 22: 'Français',
      24: 'Physique', 25: 'Langues', 26: 'Chimie'
    },
    devoirsVendredi: { 8: 'Chimie', 10: 'Français' }
  }
];

const sql = postgres(url, { onnotice: () => {} });

try {
  const classes = new Map((await sql`SELECT id, nom FROM classes`).map((c) => [c.nom, c.id]));
  const manquantes = PLANNINGS.flatMap((p) => p.classes).filter((n) => !classes.has(n));

  if (manquantes.length > 0) {
    console.error('Classes absentes de la base :', manquantes.join(', '));
    process.exit(1);
  }

  /** Ce qu'on poserait : { libelle, type, debutLe, finLe, heures, classes }. */
  const aPoser = [];

  for (const planning of PLANNINGS) {
    const ids = planning.classes.map((n) => classes.get(n));

    for (const s of planning.vacances) {
      aPoser.push({
        libelle: `Vacances — ${planning.nom} (semaine ${s})`,
        type: 'vacance',
        debutLe: lundiDe(s),
        finLe: jourDe(s, 6),
        heureDebut: '00:00',
        heureFin: '23:59',
        classes: ids,
        pour: planning.nom
      });
    }

    for (const [rang, s] of planning.concentrations.entries()) {
      aPoser.push({
        libelle: `Semaine de concentration ${rang + 1} — ${planning.nom}`,
        type: 'concentration',
        debutLe: lundiDe(s),
        finLe: jourDe(s, 6),
        heureDebut: '08:00',
        heureFin: '18:00',
        classes: ids,
        pour: planning.nom
      });
    }

    const devoir = (s, matiere, rang) => {
      const jour = jourDe(s, rang);
      aPoser.push({
        libelle: `DS ${matiere} — ${planning.nom}`,
        type: 'devoir',
        debutLe: jour,
        finLe: jour,
        heureDebut: '08:00',
        heureFin: '12:00',
        classes: ids,
        pour: planning.nom
      });
    };

    for (const [s, matiere] of Object.entries(planning.devoirs)) devoir(Number(s), matiere, SAMEDI);
    for (const [s, matiere] of Object.entries(planning.devoirsVendredi)) devoir(Number(s), matiere, VENDREDI);
  }

  aPoser.sort((a, b) => a.debutLe.localeCompare(b.debutLe) || a.libelle.localeCompare(b.libelle));

  const deja = new Set(
    (await sql`SELECT libelle, debut_le FROM periodes WHERE annee = ${ANNEE}`).map(
      (p) => `${p.libelle}|${p.debut_le instanceof Date ? p.debut_le.toISOString().slice(0, 10) : p.debut_le}`
    )
  );
  const neuves = aPoser.filter((p) => !deja.has(`${p.libelle}|${p.debutLe}`));

  const parType = {};
  for (const p of neuves) parType[p.type] = (parType[p.type] ?? 0) + 1;

  console.log(`${neuves.length} période(s) à poser — ${JSON.stringify(parType)}\n`);
  for (const p of neuves.slice(0, 8)) {
    console.log(`  ${p.type.padEnd(14)} ${p.debutLe} → ${p.finLe}  ${p.heureDebut}–${p.heureFin}  ${p.libelle}`);
  }
  if (neuves.length > 8) console.log(`  … et ${neuves.length - 8} autres`);

  if (!appliquer) {
    console.log('\nRien n’a été écrit. Relancer avec --appliquer pour que ça parte.');
  } else if (neuves.length > 0) {
    await sql.begin(async (tx) => {
      for (const p of neuves) {
        const [{ id }] = await tx`
          INSERT INTO periodes (id, annee, libelle, type, debut_le, fin_le, heure_debut, heure_fin, etat)
          VALUES (gen_random_uuid()::text, ${ANNEE}, ${p.libelle}, ${p.type}, ${p.debutLe}, ${p.finLe}, ${p.heureDebut}, ${p.heureFin}, 'planifiee')
          RETURNING id`;

        for (const classeId of p.classes) {
          await tx`INSERT INTO periodes_classes (periode_id, classe_id) VALUES (${id}, ${classeId}) ON CONFLICT DO NOTHING`;
        }
      }
    });

    const [{ count }] = await sql`SELECT count(*)::int FROM periodes WHERE annee = ${ANNEE}`;
    console.log(`\nPosées. L'agenda porte désormais ${count} période(s), toutes planifiées.`);
  } else {
    console.log('\nRien à poser : le planning est déjà là.');
  }
} finally {
  await sql.end({ timeout: 5 });
}
