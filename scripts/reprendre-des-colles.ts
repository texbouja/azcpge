/**
 * **Reprendre des colles tenues hors de la plateforme** (Sadik, 15 oct. 2026).
 *
 *   npx tsx scripts/reprendre-des-colles.ts --dossier <dir> --colleur <adresse> --semaine AAAA-MM-JJ \
 *     [--attribuer "AAAA-MM-JJ|Nom écrit=Prénom NOM"]… [--appliquer]
 *
 * Le dossier porte les rapports d'une application de bureau : un `.md` par
 * jour, chaque colle dans un bloc ```colle (YAML : eleve, date, notes
 * rub1…rubN, observations) suivi du lien de sa planche, `![[fichier#Planche N]]`.
 *
 * **Ce qui fait foi, c'est la plateforme** : chaque fiche se rattache, par
 * l'élève et le jour, à la colle réellement programmée — la séance du
 * colleur ce jour-là dont le groupe compte l'élève ; la classe, le groupe et
 * l'heure écrits dans le fichier ne servent pas. `--attribuer` rattache une
 * fiche mal nommée à l'élève qu'elle concerne.
 *
 * Écrit, comme les gestes de la plateforme : la planche (le lien recopié de
 * la banque du colleur, ses images au dépôt — `copierDeLaBanque`, en son
 * nom), l'évaluation et ses notes (rubN → la N-ième rubrique de la grille),
 * la clôture. Rien n'est publié : la voie du colleur passe d'abord à
 * `intention` (« Quand je publie ») si elle ne l'est pas.
 *
 * Sans `--appliquer`, rien ne s'écrit : le plan s'affiche. Avec, la base est
 * sauvegardée d'abord (`sauvegarder-sis.sh`, sous `deploy`).
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { and, asc, eq, gte, inArray, lt } from 'drizzle-orm';
import { parse } from 'yaml';
import { baseSis } from '@/db/client';
import {
  cohortesMembres,
  collesClotures,
  collesEvaluations,
  collesEvaluationsNotes,
  collesPlanches,
  grilleColles,
  personnes,
  seances,
  classes,
} from '@/db/schema';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne } from '@/lib/identite/mode';
import { banqueDe, copierDeLaBanque } from '@/lib/lms/banque';
import { trouverLeCompteLms } from '@/lib/lms/arborescence';
import { laVoie, poserLaVoie } from '@/lib/lms/voie';
import { tracer } from '@/lib/sis/trace';
import type { Acteur } from '@/lib/lms/acces';

const args = process.argv.slice(2);
const valeur = (nom: string) => {
  const i = args.indexOf(nom);
  return i >= 0 ? args[i + 1] : undefined;
};
const dossier = valeur('--dossier');
const colleur = valeur('--colleur')?.toLowerCase();
const semaine = valeur('--semaine');
const appliquer = args.includes('--appliquer');
const attributions = new Map<string, string>();
args.forEach((a, i) => {
  if (a === '--attribuer') {
    const [cle, cible] = (args[i + 1] ?? '').split('=');
    if (cle && cible) attributions.set(cle.trim(), cible.trim());
  }
});
if (!dossier || !colleur || !semaine || !/^\d{4}-\d{2}-\d{2}$/.test(semaine)) {
  console.error('usage : --dossier <dir> --colleur <adresse> --semaine AAAA-MM-JJ [--attribuer "date|nom=Prénom NOM"]… [--appliquer]');
  process.exit(2);
}

interface Fiche {
  fichier: string;
  date: string;
  eleveEcrit: string;
  observations: string | null;
  notes: Record<string, number>;
  lien: string | null;
}

/** Les fiches d'un rapport du jour : un bloc ```colle, puis le lien de la planche, jusqu'au bloc suivant. */
function lesFiches(fichier: string, texte: string): Fiche[] {
  const fiches: Fiche[] = [];
  const bloc = /```colle\n([\s\S]*?)```([\s\S]*?)(?=```colle|$)/g;
  for (const m of texte.matchAll(bloc)) {
    const y = parse(m[1]) as Record<string, unknown>;
    const lien = /!\[\[([^\]#|\n]+?)#\s*Planche\s+(\d+)\s*\]\]/i.exec(m[2]);
    const obs = typeof y.observations === 'string' ? y.observations.trim() : '';
    fiches.push({
      fichier,
      date: String(y.date),
      eleveEcrit: String(y.eleve ?? '').trim(),
      observations: obs || null,
      notes: Object.fromEntries(Object.entries((y.notes ?? {}) as Record<string, unknown>).map(([k, v]) => [k, Number(v)])),
      // Le nom de banque s'écrit sans `.md` : c'est ainsi que la banque appelle ses fichiers.
      lien: lien ? `![[${lien[1].trim().replace(/\.md$/i, '')}#Planche ${lien[2]}]]` : null,
    });
  }
  return fiches;
}

// ----------------------------------------------------- les noms, rapprochés
const mots = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .split(/[^A-Z]+/)
    .filter(Boolean);
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
/** L'écart entre un nom écrit et une personne : chaque mot écrit au plus proche des siens ; l'ordre importe peu. */
function ecart(ecrit: string, prenom: string, nom: string): number {
  const e = mots(ecrit);
  const p = mots(`${prenom} ${nom}`);
  if (e.length !== p.length) return Infinity;
  return e.reduce((s, m) => s + Math.min(...p.map((x) => distance(m, x))), 0);
}

(async () => {
  const base = baseSis();
  const [moi] = await base.select({ id: personnes.id, email: personnes.email }).from(personnes).where(eq(personnes.email, colleur)).limit(1);
  if (!moi) throw new Error(`Colleur introuvable : ${colleur}`);

  // Les colles programmées du colleur, cette semaine-là, et les élèves de leurs groupes.
  const lundi = new Date(`${semaine}T00:00:00Z`);
  const fin = new Date(lundi.getTime() + 7 * 86_400_000).toISOString().slice(0, 10);
  const colles = await base
    .select({ id: seances.id, creneauId: seances.creneauColleId, debut: seances.debut, cohorteId: seances.cohorteId, matiereId: seances.matiereId, annee: seances.annee, classe: classes.nom })
    .from(seances)
    .innerJoin(classes, eq(classes.id, seances.classeId))
    .where(and(eq(seances.colleurId, moi.id), eq(seances.type, 'colle'), gte(seances.debut, `${semaine}T00:00:00`), lt(seances.debut, `${fin}T00:00:00`)))
    .orderBy(asc(seances.debut));
  const membres = await base
    .select({ cohorteId: cohortesMembres.cohorteId, id: personnes.id, prenom: personnes.prenom, nom: personnes.nom })
    .from(cohortesMembres)
    .innerJoin(personnes, eq(personnes.id, cohortesMembres.personneId))
    .where(inArray(cohortesMembres.cohorteId, colles.map((c) => c.cohorteId).filter((x): x is string => !!x)));

  const fiches = readdirSync(dossier)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .flatMap((f) => lesFiches(f, readFileSync(join(dossier, f), 'utf8')));

  // Chaque fiche, à sa colle : l'élève dans le groupe d'une colle de ce jour.
  const plan = fiches.map((f) => {
    const cible = attributions.get(`${f.date}|${f.eleveEcrit}`);
    const du = colles.filter((c) => c.debut.slice(0, 10) === f.date);
    const candidats = du.flatMap((c) =>
      membres.filter((m) => m.cohorteId === c.cohorteId).map((m) => ({ colle: c, eleve: m, ecart: ecart(cible ?? f.eleveEcrit, m.prenom, m.nom) }))
    );
    candidats.sort((a, b) => a.ecart - b.ecart);
    const retenu = candidats[0] && candidats[0].ecart <= 4 && (!candidats[1] || candidats[1].ecart > candidats[0].ecart) ? candidats[0] : null;
    return { fiche: f, retenu, attribuee: !!cible };
  });

  const doublons = new Set<string>();
  const vus = new Set<string>();
  for (const p of plan) if (p.retenu) (vus.has(p.retenu.eleve.id) ? doublons : vus).add(p.retenu.eleve.id);

  // La grille de la matière : rubN est la N-ième rubrique, dans l'ordre.
  const matieres = [...new Set(colles.map((c) => c.matiereId).filter((x): x is string => !!x))];
  const annee = colles[0]?.annee;
  const grille = annee
    ? await base.select({ id: grilleColles.id, matiereId: grilleColles.matiereId, libelle: grilleColles.libelle, maximum: grilleColles.maximum }).from(grilleColles).where(and(eq(grilleColles.annee, annee), inArray(grilleColles.matiereId, matieres))).orderBy(asc(grilleColles.rang))
    : [];

  // La banque du colleur, lue en son nom, comme la plateforme la lit.
  const { jeton } = await jetonAuNomDe(moi.email!, 'reprise-des-colles');
  const creds = { serverUrl: stalwartInterne(), authHeader: `Bearer ${jeton}`, username: moi.email!, hasSessionCookie: false, slot: 0, trusted: true };
  const acteur = {
    base,
    creds,
    adresse: moi.email!,
    domaine: moi.email!.split('@')[1],
    lmsId: await trouverLeCompteLms(creds, moi.email!.split('@')[1]),
  } as unknown as Acteur;
  const banque = await banqueDe(acteur);
  const planche = (lien: string | null) => {
    const m = lien && /!\[\[(.+)#Planche (\d+)\]\]/.exec(lien);
    if (!m) return null;
    return banque.find((b) => b.nom === m[1])?.planches.find((p) => p.numero === Number(m[2])) ?? null;
  };

  // ------------------------------------------------------------- le plan
  let ecueils = 0;
  for (const p of plan) {
    const f = p.fiche;
    const r = p.retenu;
    const notes = Object.keys(f.notes).sort((a, b) => Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, '')));
    const rubriques = r ? grille.filter((g) => g.matiereId === r.colle.matiereId) : [];
    const horsGrille = notes.some((k, i) => !rubriques[i] || f.notes[k] < 0 || f.notes[k] > Number(rubriques[i].maximum));
    const sansPlanche = !!f.lien && !planche(f.lien);
    const doublon = r && doublons.has(r.eleve.id);
    const ko = !r || horsGrille || sansPlanche || doublon || notes.length !== rubriques.length;
    if (ko) ecueils++;
    console.log(
      `${ko ? '✗' : '✓'} ${f.date} « ${f.eleveEcrit} »${p.attribuee ? ' (attribuée)' : ''} → ` +
        (r ? `${r.eleve.prenom} ${r.eleve.nom}, ${r.colle.classe} ${r.colle.debut.slice(11, 16)}` : 'aucune colle') +
        ` · ${f.lien ?? 'sans planche'}${sansPlanche ? ' (introuvable dans la banque)' : ''}` +
        ` · ${notes.map((k) => f.notes[k]).join(' ')} = ${notes.reduce((s, k) => s + f.notes[k], 0)}` +
        `${horsGrille ? ' (hors grille)' : ''}${doublon ? ' (élève en double)' : ''}${f.observations ? ' · observations' : ''}`
    );
  }
  const sansFiche = colles.flatMap((c) => membres.filter((m) => m.cohorteId === c.cohorteId && !plan.some((p) => p.retenu?.eleve.id === m.id && p.retenu.colle.id === c.id)).map((m) => `${m.prenom} ${m.nom} (${c.debut.slice(0, 16)})`));
  console.log(`\n${plan.length} fiches, ${colles.length} colles programmées ; élèves programmés sans fiche : ${sansFiche.length ? sansFiche.join(', ') : 'aucun'}`);
  const voie = await laVoie(base, moi.id);
  console.log(`voie de publication : ${voie.voie}${voie.choisie ? '' : ' (par défaut)'}${voie.voie !== 'intention' ? ' → intention' : ''}`);
  if (ecueils) {
    console.log(`\n${ecueils} écueil(s) : rien ne s'écrit.`);
    process.exit(1);
  }
  if (!appliquer) {
    console.log('\nRien n’a été écrit. Relancer avec --appliquer.');
    process.exit(0);
  }

  // ------------------------------------------------------------ l'écriture
  console.log('\nSauvegarde de la base…');
  execFileSync('sudo', ['-u', 'deploy', '--', join(process.cwd(), 'scripts/sauvegarder-sis.sh'), 'avant-reprise-des-colles'], { stdio: 'inherit' });

  // Rien ne s'affiche chez l'élève avant le geste Publier du colleur.
  if (voie.voie !== 'intention') await poserLaVoie(base, moi.id, 'intention');

  for (const { fiche: f, retenu: r } of plan) {
    const c = r!.colle;
    const seance = { creneauId: c.creneauId!, semaine, classe: c.classe };
    const { markdown } = f.lien ? await copierDeLaBanque(acteur, seance, f.lien) : { markdown: '' };
    await base.delete(collesPlanches).where(and(eq(collesPlanches.creneauId, seance.creneauId), eq(collesPlanches.semaine, semaine), eq(collesPlanches.eleveId, r!.eleve.id)));
    if (markdown) await base.insert(collesPlanches).values({ id: randomUUID(), creneauId: seance.creneauId, semaine, eleveId: r!.eleve.id, mode: 'markdown', source: markdown, auteur: moi.email! });

    const rubriques = grille.filter((g) => g.matiereId === c.matiereId);
    const notes = Object.keys(f.notes).sort((a, b) => Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, '')));
    await base.delete(collesEvaluations).where(and(eq(collesEvaluations.creneauId, seance.creneauId), eq(collesEvaluations.semaine, semaine), eq(collesEvaluations.eleveId, r!.eleve.id)));
    const id = randomUUID();
    await base.insert(collesEvaluations).values({ id, creneauId: seance.creneauId, semaine, eleveId: r!.eleve.id, observations: f.observations, auteur: moi.email! });
    await base.insert(collesEvaluationsNotes).values(notes.map((k, i) => ({ evaluationId: id, rubriqueId: rubriques[i].id, note: String(f.notes[k]) })));
  }
  for (const c of colles) {
    await base.insert(collesClotures).values({ creneauId: c.creneauId!, semaine, closePar: moi.email! }).onConflictDoNothing();
    await tracer({ sujet: moi.email!, role: 'service', genre: 'ecriture', objet: 'evaluation_de_colle', objetId: `${c.creneauId}|${semaine}`, detail: 'reprise hors plateforme : évaluée et close, non publiée' });
  }
  console.log(`\n✓ ${plan.length} fiches reprises, ${colles.length} colles closes, rien de publié.`);
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
