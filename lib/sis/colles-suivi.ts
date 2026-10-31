import { and, asc, eq, gte, inArray, isNotNull, lt, sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { collesEvaluations, collesEvaluationsNotes, collesGrilles, collesGrillesChoisies, grilleColles, matieres, personnes, presences, seances } from '@/db/schema';
import { nomAffiche, normaliserNom } from '@/lib/sis/noms';
import { moyenneDeColles, type MatiereDeColles } from '@/lib/sis/colles-moyenne';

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
  const resultat = new Map<string, MatiereDeColles[]>();
  if (!eleveIds.length) return resultat;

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
    .where(and(inArray(collesEvaluations.eleveId, eleveIds), eq(seances.annee, annee), eq(seances.type, 'colle')))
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
    .where(and(inArray(presences.personneId, eleveIds), eq(presences.presence, 'absent'), eq(seances.annee, annee), isNotNull(seances.creneauColleId), eq(seances.type, 'colle')));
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
