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
 * **Ce que ce script pose** : les vacances, les semaines de concentration,
 * les devoirs surveillés, les concours blancs et les conseils de classe.
 *
 * **Ce qu'il ne pose pas** : les **jours fériés**, dont le PDF ne laisse pas
 * déduire le quantième avec certitude.
 *
 * **Deux réserves, écrites plutôt que devinées.** Le planning découpe chaque
 * concours blanc en épreuves écrites puis orales, mais la frontière tombe au
 * milieu de la semaine et l'extraction de texte perd la colonne du jour : le
 * concours blanc est donc posé d'un bloc, du lundi au vendredi. De même, le
 * conseil de classe n'apparaît qu'en commentaire de semaine — le document dit
 * *quelle semaine*, jamais *quel jour* — et il est posé sur la semaine. L'un
 * et l'autre se resserrent d'un geste depuis l'écran le jour où on saura.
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
import {
  ANNEE,
  devoirsDuPlanning,
  jourDe,
  lundiDe,
  PLANNINGS,
  VENDREDI
} from './planning-du-centre.mjs';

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

    /**
     * **La matière est une donnée, pas un morceau de titre.** La première
     * rédaction ne la mettait que dans le libellé, faute de colonne : les 49 DS
     * de l'année sont restés illisibles jusqu'à ce qu'on les reprenne.
     */
    for (const ds of devoirsDuPlanning(planning)) {
      aPoser.push({
        libelle: `DS ${ds.nom} — ${planning.nom}`,
        matiereId: ds.matiereId,
        type: 'devoir',
        debutLe: ds.jour,
        finLe: ds.jour,
        heureDebut: '08:00',
        heureFin: '12:00',
        classes: ids,
        pour: planning.nom
      });
    }

    // Le concours blanc occupe la semaine ouvrée, écrites et orales ensemble :
    // le document les sépare, mais pas à une date qu'on puisse lire.
    for (const [s, trimestre] of Object.entries(planning.concoursBlancs ?? {})) {
      aPoser.push({
        libelle: `Concours blanc ${trimestre} — ${planning.nom}`,
        type: 'concours',
        debutLe: lundiDe(Number(s)),
        finLe: jourDe(Number(s), VENDREDI),
        heureDebut: '08:00',
        heureFin: '18:00',
        classes: ids,
        pour: planning.nom
      });
    }

    // Le conseil de classe est un commentaire de semaine. Le poser sur la
    // semaine dit ce que le document dit ; le poser sur un jour dirait plus.
    for (const [s, trimestre] of Object.entries(planning.conseils ?? {})) {
      aPoser.push({
        libelle: `Conseil de classe ${trimestre} — ${planning.nom}`,
        type: 'conseil',
        debutLe: lundiDe(Number(s)),
        finLe: jourDe(Number(s), VENDREDI),
        heureDebut: '08:00',
        heureFin: '18:00',
        classes: ids,
        pour: planning.nom
      });
    }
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
