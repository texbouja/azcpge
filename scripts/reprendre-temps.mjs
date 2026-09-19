#!/usr/bin/env node
/**
 * **La reprise du temporel de cpgesis.**
 *
 * Suite de `reprendre-cpge.mjs`, qui avait pris le non-temporel et laissé le
 * reste au dump : 133 règles, 3 567 séances, 3 périodes et leurs 27 classes,
 * 58 présences. C'est la mémoire de l'année du centre.
 *
 * **Deux traductions, et elles ne sont pas cosmétiques :**
 *
 * 1. **la matière devient une clé.** Elle était du texte libre chez cpgesis ;
 *    la liste du centre existe depuis 0.02.4, et c'est elle qui fait foi. Une
 *    matière du dump qui ne s'y retrouve pas **arrête la reprise** plutôt que
 *    d'entrer sous un nom approchant ;
 * 2. **le professeur ne se reprend pas.** Il se déduit de la classe et de la
 *    matière (règle du centre, tenue en base depuis 0009). Le recopier ici
 *    serait une troisième vérité. La reprise **vérifie** en revanche que
 *    chaque règle trouve son professeur, et dit lesquelles n'en ont pas.
 *
 * Les mêmes gardes que les autres reprises : étape nommée (`--appliquer`),
 * `ON CONFLICT DO NOTHING`, une seule transaction.
 *
 *   node scripts/reprendre-temps.mjs                dit ce qu'il reprendrait
 *   node scripts/reprendre-temps.mjs --appliquer    reprend
 */
/* eslint-disable no-undef -- script node, hors des globales du navigateur */
import { readFileSync } from 'node:fs';
import postgres from 'postgres';

const url = process.env.SIS_DATABASE_URL;
const DUMP =
  process.argv.find((a) => a.startsWith('--dump='))?.slice(7) ??
  '/opt/cpge/.build/sauvegardes/avant-migration-2026-09-15T20-16-06-364Z.sql';

if (!url) {
  console.error('SIS_DATABASE_URL manque.');
  process.exit(1);
}

const appliquer = process.argv.includes('--appliquer');

/**
 * Le dump est un `pg_dump --data-only` : des blocs `COPY <table> FROM stdin;`
 * terminés par `\.`. Les `COPY` n'y nomment pas leurs colonnes — **l'ordre
 * vient des migrations de cpgesis**, pas d'une supposition, et il est déclaré
 * ici table par table.
 */
const texte = readFileSync(DUMP, 'utf8');

function bloc(table) {
  const m = texte.match(new RegExp(`^COPY ${table} .*?$\\n([\\s\\S]*?)^\\\\\\.$`, 'm'));
  if (!m) return [];
  return m[1]
    .split('\n')
    .filter(Boolean)
    .map((l) => l.split('\t').map((v) => (v === '\\N' ? null : v)));
}

const COLONNES = {
  regles_seance: ['id', 'annee', 'classe_id', 'groupe_id', 'type', 'matiere', 'tutor_id', 'salle', 'debut_le', 'heure_debut', 'heure_fin', 'rrule', 'exdates'],
  periodes: ['id', 'annee', 'libelle', 'type', 'debut_le', 'fin_le', 'heure_debut', 'heure_fin', 'etat', 'integree_le'],
  periodes_classes: ['periode_id', 'classe_id'],
  seances: ['id', 'type', 'annee', 'classe_id', 'groupe_id', 'tutor_id', 'debut', 'fin', 'salle', 'matiere', 'regle_id', 'detachee', 'periode_id'],
  presences: ['id', 'seance_id', 'personne_id', 'presence', 'constatee_par', 'constatee_le', 'etat', 'justifiee_par', 'justifiee_le', 'motif']
};

const lire = (table) =>
  bloc(table).map((ligne) => Object.fromEntries(COLONNES[table].map((c, i) => [c, ligne[i] ?? null])));

const sql = postgres(url, { onnotice: () => {} });

/**
 * **Une heure murale ne passe pas par le pilote telle quelle.**
 *
 * `postgres.js` reconnaît `AAAA-MM-JJ HH:MM:SS`, en fait une `Date` — donc un
 * instant, lu dans le fuseau de la machine — et l'envoie en UTC. Une reprise
 * faite depuis une machine à Berlin décalait ainsi les 3 567 séances de deux
 * heures, en silence : la base disait 06:00 là où le centre dit 08:00.
 *
 * Séparer la date de l'heure suffit à l'en empêcher : ni l'une ni l'autre ne
 * ressemble à un instant, et c'est le serveur qui les rassemble. C'est la
 * règle d'AGENTS prise au pied de la lettre — **aucun code n'emprunte de
 * fuseau**, pas même par l'intermédiaire d'une bibliothèque.
 */
function mural(valeur) {
  if (!valeur) return null;
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)/.exec(valeur);
  if (!m) throw new Error(`heure murale illisible : ${valeur}`);

  return sql`(${m[1]} || ' ' || ${m[2]})::timestamp`;
}

try {
  const matieres = new Map((await sql`SELECT id, nom FROM matieres`).map((m) => [m.nom, m.id]));
  const classes = new Set((await sql`SELECT id FROM classes`).map((c) => c.id));
  const personnes = new Set((await sql`SELECT id FROM personnes`).map((p) => p.id));

  const regles = lire('regles_seance');
  const periodes = lire('periodes');
  const periodesClasses = lire('periodes_classes');
  const seances = lire('seances');
  const presences = lire('presences');

  // **Une matière qui ne se retrouve pas arrête tout.** Entrer sous un nom
  // approchant figerait la divergence au lieu de la révéler.
  const inconnues = new Set(
    [...regles, ...seances].map((r) => r.matiere).filter((m) => m && !matieres.has(m))
  );

  if (inconnues.size > 0) {
    console.error('Matières du dump absentes de la liste du centre :');
    for (const m of inconnues) console.error(`  ${m}`);
    process.exit(1);
  }

  // Le professeur ne se reprend pas, mais la reprise vérifie qu'il se déduira.
  const affectes = new Set(
    (await sql`SELECT classe_id, matiere_id FROM affectations`).map((a) => `${a.classe_id}|${a.matiere_id}`)
  );
  const orphelines = regles.filter((r) => !affectes.has(`${r.classe_id}|${matieres.get(r.matiere)}`));

  console.log(`Dump : ${DUMP}\n`);
  console.log(`  règles           ${String(regles.length).padStart(5)}`);
  console.log(`  périodes         ${String(periodes.length).padStart(5)}  (${periodesClasses.length} liens de classe)`);
  console.log(`  séances          ${String(seances.length).padStart(5)}`);
  console.log(`  présences        ${String(presences.length).padStart(5)}`);

  if (orphelines.length > 0) {
    console.log(`\n⚠ ${orphelines.length} règle(s) dont le professeur ne se déduira pas :`);
    const vues = new Set();
    for (const r of orphelines) {
      const cle = `${r.classe_id}|${r.matiere}`;
      if (vues.has(cle)) continue;
      vues.add(cle);
      console.log(`    classe ${r.classe_id}  ${r.matiere}`);
    }
    console.log('  (elles entrent quand même : le manque est dans les affectations, pas dans le temps)');
  }

  if (!appliquer) {
    console.log('\nRien n’a été écrit. Relancer avec --appliquer pour que ça parte.');
  } else {
    await sql.begin(async (tx) => {
      for (const r of regles) {
        if (!classes.has(r.classe_id)) continue;
        await tx`INSERT INTO regles_seance (id, annee, classe_id, groupe_id, type, matiere_id, salle, debut_le, heure_debut, heure_fin, rrule, exdates)
                 VALUES (${r.id}, ${r.annee}, ${r.classe_id}, ${r.groupe_id}, ${r.type}, ${matieres.get(r.matiere)}, ${r.salle}, ${r.debut_le}, ${r.heure_debut}, ${r.heure_fin}, ${r.rrule}, ${r.exdates})
                 ON CONFLICT DO NOTHING`;
      }
      for (const p of periodes) {
        await tx`INSERT INTO periodes (id, annee, libelle, type, debut_le, fin_le, heure_debut, heure_fin, etat, integree_le)
                 VALUES (${p.id}, ${p.annee}, ${p.libelle}, ${p.type}, ${p.debut_le}, ${p.fin_le}, ${p.heure_debut}, ${p.heure_fin}, ${p.etat}, ${p.integree_le})
                 ON CONFLICT DO NOTHING`;
      }
      for (const l of periodesClasses) {
        if (!classes.has(l.classe_id)) continue;
        await tx`INSERT INTO periodes_classes (periode_id, classe_id) VALUES (${l.periode_id}, ${l.classe_id}) ON CONFLICT DO NOTHING`;
      }
      for (const s of seances) {
        if (!classes.has(s.classe_id)) continue;
        await tx`INSERT INTO seances (id, type, annee, classe_id, groupe_id, matiere_id, debut, fin, salle, regle_id, periode_id, detachee)
                 VALUES (${s.id}, ${s.type}, ${s.annee}, ${s.classe_id}, ${s.groupe_id}, ${s.matiere ? matieres.get(s.matiere) : null}, ${mural(s.debut)}, ${mural(s.fin)}, ${s.salle}, ${s.regle_id}, ${s.periode_id}, ${s.detachee === 't'})
                 ON CONFLICT DO NOTHING`;
      }
      for (const p of presences) {
        if (!personnes.has(p.personne_id)) continue;
        await tx`INSERT INTO presences (id, seance_id, personne_id, presence, constatee_par, constatee_le, etat, justifiee_par, justifiee_le, motif)
                 VALUES (${p.id}, ${p.seance_id}, ${p.personne_id}, ${p.presence}, ${personnes.has(p.constatee_par) ? p.constatee_par : null}, ${p.constatee_le}, ${p.etat}, ${p.justifiee_par}, ${p.justifiee_le}, ${p.motif})
                 ON CONFLICT DO NOTHING`;
      }
    });

    const [{ count: nr }] = await sql`SELECT count(*)::int FROM regles_seance`;
    const [{ count: ns }] = await sql`SELECT count(*)::int FROM seances`;
    const [{ count: np }] = await sql`SELECT count(*)::int FROM periodes`;
    const [{ count: npr }] = await sql`SELECT count(*)::int FROM presences`;
    console.log(`\nRepris : ${nr} règles, ${ns} séances, ${np} périodes, ${npr} présences.`);

    /**
     * **Ce qu'on a lu n'est pas ce qu'on a écrit**, et c'est la seule chose
     * qui compte. Une reprise qui annonce « 133 règles » en ayant inséré 132
     * ne se remarque pas : il a fallu, un jour, compter les règles par classe
     * et les comparer au dump pour découvrir qu'une d'elles manquait — MP2,
     * mathématiques, le mercredi. Le script dit désormais l'écart.
     */
    const ecarts = [
      ['règles', regles.filter((r) => classes.has(r.classe_id)).length, nr],
      ['périodes', periodes.length, np],
      ['séances', seances.filter((s) => classes.has(s.classe_id)).length, ns],
      ['présences', presences.filter((p) => personnes.has(p.personne_id)).length, npr]
    ].filter(([, lu, ecrit]) => lu !== ecrit);

    if (ecarts.length > 0) {
      console.error('\n⚠ La base ne porte pas ce que le dump annonce :');
      for (const [quoi, lu, ecrit] of ecarts) console.error(`    ${quoi} : ${lu} lue(s), ${ecrit} en base`);
      console.error('  (un écart peut être légitime si la base portait déjà des lignes)');
      process.exitCode = 1;
    }
  }
} finally {
  await sql.end({ timeout: 5 });
}
