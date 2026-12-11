import { and, asc, eq, gte, inArray, isNotNull, lt, sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { classes, collesEvaluations, collesEvaluationsNotes, collesGrilles, collesGrillesChoisies, grilleColles, inscriptions, matieres, personnes, presences, seances, trimestres } from '@/db/schema';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { biaisDesColleurs, noteAjustee, type BiaisDuColleur, type NoteObservee } from '@/lib/sis/colles-biais';
import { nomAffiche, normaliserNom } from '@/lib/sis/noms';
import { moyenneDeColles, type ColleDeSuivi, type MatiereDeColles } from '@/lib/sis/colles-moyenne';

export { collesEntre, moyenneDeColles, type ColleDeSuivi, type MatiereDeColles } from '@/lib/sis/colles-moyenne';

type Base = ReturnType<typeof baseSis>;

/**
 * **Les colles évaluées, lues en base** (chantier 0.22, lot 9). Le calcul de
 * la moyenne, pur, vit dans `colles-moyenne.ts`, que l'écran lit aussi.
 */
/**
 * **Les colles évaluées de ces élèves**, une année, par élève puis matière.
 *
 * L'évaluation retrouve sa séance par le créneau et la semaine : c'est elle
 * qui dit le jour, la matière et le colleur. La note se somme ici, le barème
 * se lit dans la grille de la colle (0.22.12) — la grille par défaut de la
 * matière pour une colle qui n'en a pas posé. La simulation de l'oral n'y entre
 * pas : hors évaluation, elle ne compte ni au relevé ni aux moyennes (0.33).
 */
export async function collesDesEleves(base: Base, { annee, eleveIds }: { annee: string; eleveIds: string[] }): Promise<Map<string, MatiereDeColles[]>> {
  // Les biais se mesurent sur toutes les colles de l'année : elles se lisent une fois, pour eux et pour ces élèves (0.13.9).
  const toutes = await lireLesColles(base, annee, null);
  const resultat = new Map(eleveIds.filter((id) => toutes.has(id)).map((id) => [id, toutes.get(id)!]));
  if (!resultat.size) return resultat;
  const { groupes, cle } = await biaisDesColles(base, annee, toutes);
  for (const [eleveId, ms] of resultat)
    for (const m of ms) {
      for (const c of m.colles) {
        const n = surVingt(c);
        if (n === null || !c.colleurId) continue;
        const b = groupes.get(cle(m.matiereId, eleveId, c.jour))?.biais.get(c.colleurId)?.biais ?? 0;
        if (b !== 0) c.ajustee = noteAjustee(n, b);
      }
      m.moyenne = moyenneDeColles(m.colles);
    }
  return resultat;
}

const surVingt = (c: ColleDeSuivi) => (c.absent || c.note === null || c.bareme <= 0 ? null : (c.note / c.bareme) * 20);

export interface GroupeDeColleurs {
  matiereId: string;
  niveau: string;
  trimestre: number;
  /** Hors de l'ajustement par décision du centre : les biais se montrent, ne s'appliquent pas. */
  exclue: boolean;
  biais: Map<string, BiaisDuColleur>;
}

/**
 * **Les biais des colleurs de l'année** (0.22.20), par matière, niveau et
 * trimestre — sur les notes de **tous** les élèves, quels que soient ceux
 * qu'on lit. Une matière que le centre garde brute garde ses biais à zéro,
 * mais leur mesure se montre à la direction. L'ajustement coupé (0.22.21),
 * rien ne se mesure : aucun groupe.
 */
export async function biaisDesColles(base: Base, annee: string, dejaLues?: Map<string, MatiereDeColles[]>) {
  const configuration = await lireLaConfiguration(base);
  const cleVide = (matiereId: string, eleveId: string, jour: string) => `${matiereId}|${eleveId}|${jour}`;
  // **Ajustement coupé** (0.22.21) : rien ne se mesure, la moyenne est celle des notes.
  if (!configuration.collesAjustement) return { groupes: new Map<string, GroupeDeColleurs>(), cle: cleVide };
  const { collesSansAjustement } = configuration;
  const [bornes, niveaux, toutes] = await Promise.all([
    base.select({ rang: trimestres.rang, debut: trimestres.debut, fin: trimestres.fin }).from(trimestres).where(eq(trimestres.annee, annee)),
    base.select({ eleveId: inscriptions.personneId, niveau: classes.niveau }).from(inscriptions).innerJoin(classes, eq(classes.id, inscriptions.classeId)).where(eq(inscriptions.annee, annee)),
    dejaLues ?? lireLesColles(base, annee, null)
  ]);
  const niveauDe = new Map(niveaux.map((n) => [n.eleveId, n.niveau]));
  const trimestreDe = (jour: string) => bornes.find((b) => jour >= String(b.debut).slice(0, 10) && jour <= String(b.fin).slice(0, 10))?.rang ?? null;
  const cle = (matiereId: string, eleveId: string, jour: string) => `${matiereId}|${niveauDe.get(eleveId) ?? ''}|${trimestreDe(jour) ?? ''}`;

  const notes = new Map<string, { matiereId: string; niveau: string; trimestre: number; obs: NoteObservee[] }>();
  for (const [eleveId, ms] of toutes)
    for (const m of ms)
      for (const c of m.colles) {
        const n = surVingt(c);
        const t = trimestreDe(c.jour);
        const niveau = niveauDe.get(eleveId);
        if (n === null || !c.colleurId || t === null || !niveau) continue;
        const k = cle(m.matiereId, eleveId, c.jour);
        const g = notes.get(k) ?? { matiereId: m.matiereId, niveau, trimestre: t, obs: [] };
        g.obs.push({ eleve: eleveId, colleur: c.colleurId, sur20: n });
        notes.set(k, g);
      }

  const groupes = new Map<string, GroupeDeColleurs>();
  for (const [k, g] of notes) {
    const exclue = collesSansAjustement.includes(g.matiereId);
    const mesures = biaisDesColleurs(g.obs);
    const biais = exclue ? new Map([...mesures].map(([c, b]) => [c, { ...b, biais: 0 }])) : mesures;
    groupes.set(k, { matiereId: g.matiereId, niveau: g.niveau, trimestre: g.trimestre, exclue, biais });
  }
  return { groupes, cle };
}

/** Les colles évaluées de ces élèves — de tous, avec `null`. */
async function lireLesColles(base: Base, annee: string, eleveIds: string[] | null): Promise<Map<string, MatiereDeColles[]>> {
  const resultat = new Map<string, MatiereDeColles[]>();
  if (eleveIds && !eleveIds.length) return resultat;

  const lignes = await base
    .selectDistinctOn([collesEvaluations.id], {
      id: collesEvaluations.id,
      eleveId: collesEvaluations.eleveId,
      presence: presences.presence,
      observations: collesEvaluations.observations,
      seanceId: seances.id,
      debut: seances.debut,
      matiereId: seances.matiereId,
      matiere: matieres.nom,
      colleurId: seances.colleurId,
      colleurNom: personnes.nom,
      colleurPrenom: personnes.prenom,
      grilleId: collesGrillesChoisies.grilleId
    })
    .from(collesEvaluations)
    .innerJoin(
      seances,
      and(
        eq(seances.creneauColleId, collesEvaluations.creneauId),
        gte(seances.debut, sql`${collesEvaluations.semaine}::timestamp`),
        lt(seances.debut, sql`${collesEvaluations.semaine}::timestamp + interval '7 days'`)
      )
    )
    .innerJoin(matieres, eq(matieres.id, seances.matiereId))
    .leftJoin(personnes, eq(personnes.id, seances.colleurId))
    .leftJoin(collesGrillesChoisies, and(eq(collesGrillesChoisies.creneauId, collesEvaluations.creneauId), eq(collesGrillesChoisies.semaine, collesEvaluations.semaine)))
    // L'absence se lit à l'appel de la séance (*Absences*), jamais à part.
    .leftJoin(presences, and(eq(presences.seanceId, seances.id), eq(presences.personneId, collesEvaluations.eleveId)))
    .where(and(eleveIds ? inArray(collesEvaluations.eleveId, eleveIds) : undefined, eq(seances.annee, annee), eq(seances.type, 'colle')))
    .orderBy(asc(collesEvaluations.id), asc(seances.debut));

  /**
   * **Les absents sans évaluation** : un élève absent à l'appel de sa colle
   * n'est pas évalué, mais son absence se montre à sa place, parmi ses colles.
   */
  const absences = await base
    .select({
      id: presences.id,
      eleveId: presences.personneId,
      seanceId: seances.id,
      debut: seances.debut,
      matiereId: seances.matiereId,
      matiere: matieres.nom,
      colleurId: seances.colleurId,
      colleurNom: personnes.nom,
      colleurPrenom: personnes.prenom
    })
    .from(presences)
    .innerJoin(seances, eq(seances.id, presences.seanceId))
    .innerJoin(matieres, eq(matieres.id, seances.matiereId))
    .leftJoin(personnes, eq(personnes.id, seances.colleurId))
    .where(and(eleveIds ? inArray(presences.personneId, eleveIds) : undefined, eq(presences.presence, 'absent'), eq(seances.annee, annee), isNotNull(seances.creneauColleId), eq(seances.type, 'colle')));
  const evaluees = new Set(lignes.map((l) => `${l.eleveId}|${l.debut}`));
  const absentsSeuls = absences
    .filter((a) => !evaluees.has(`${a.eleveId}|${a.debut}`))
    .map((a) => ({ ...a, presence: 'absent' as string | null, observations: null as string | null }));

  if (!lignes.length && !absentsSeuls.length) return resultat;

  const [lesNotes, grille] = await Promise.all([
    lignes.length
      ? base
          .select({ evaluationId: collesEvaluationsNotes.evaluationId, somme: sql<string>`sum(${collesEvaluationsNotes.note})`, nombre: sql<number>`count(*)::int` })
          .from(collesEvaluationsNotes)
          .where(inArray(collesEvaluationsNotes.evaluationId, lignes.map((l) => l.id)))
          .groupBy(collesEvaluationsNotes.evaluationId)
      : [],
    base
      .select({ grilleId: collesGrilles.id, matiereId: collesGrilles.matiereId, parDefaut: collesGrilles.parDefaut, bareme: sql<string>`sum(${grilleColles.maximum})`, rubriques: sql<number>`count(*)::int` })
      .from(collesGrilles)
      .innerJoin(grilleColles, eq(grilleColles.grilleId, collesGrilles.id))
      .where(eq(collesGrilles.annee, annee))
      .groupBy(collesGrilles.id)
  ]);
  const somme = new Map(lesNotes.map((n) => [n.evaluationId, Number(n.somme)]));
  const notees = new Map(lesNotes.map((n) => [n.evaluationId, Number(n.nombre)]));
  const bareme = new Map(grille.map((g) => [g.grilleId, Number(g.bareme)]));
  const rubriques = new Map(grille.map((g) => [g.grilleId, Number(g.rubriques)]));
  const parDefaut = new Map(grille.filter((g) => g.parDefaut).map((g) => [g.matiereId, g.grilleId]));
  const grilleDe = (l: { matiereId: string | null; grilleId?: string | null }) => l.grilleId ?? (l.matiereId ? parDefaut.get(l.matiereId) : undefined) ?? '';

  for (const l of [...lignes, ...absentsSeuls].sort((a, b) => a.debut.localeCompare(b.debut))) {
    if (!l.matiereId) continue;
    // Un brouillon (fiche pas encore entière) n'est pas encore une colle notée.
    if (l.presence !== 'absent' && (notees.get(l.id) ?? 0) < (rubriques.get(grilleDe(l)) ?? 1)) continue;
    const parMatiere = resultat.get(l.eleveId) ?? [];
    let m = parMatiere.find((x) => x.matiereId === l.matiereId);
    if (!m) {
      m = { matiereId: l.matiereId, matiere: l.matiere, colles: [], moyenne: null };
      parMatiere.push(m);
    }
    m.colles.push({
      id: l.id,
      jour: l.debut.slice(0, 10),
      colleur: l.colleurNom ? nomAffiche(l.colleurPrenom ?? '', l.colleurNom) : null,
      colleurNom: l.colleurNom ? normaliserNom(l.colleurNom) : null,
      colleurId: l.colleurId,
      seanceId: l.seanceId,
      absent: l.presence === 'absent',
      note: l.presence === 'absent' ? null : Math.round((somme.get(l.id) ?? 0) * 100) / 100,
      bareme: bareme.get(grilleDe(l)) ?? 0,
      observations: l.observations
    });
    resultat.set(l.eleveId, parMatiere);
  }
  for (const parMatiere of resultat.values()) {
    for (const m of parMatiere) m.moyenne = moyenneDeColles(m.colles);
    parMatiere.sort((a, b) => a.matiere.localeCompare(b.matiere));
  }
  return resultat;
}
