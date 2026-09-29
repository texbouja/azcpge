import { and, asc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { collesEvaluations, collesEvaluationsNotes, grilleColles, matieres, personnes, seances } from '@/db/schema';
import { nomAffiche } from '@/lib/sis/noms';

type Base = ReturnType<typeof baseSis>;

/**
 * **Les colles d'un élève, et leur moyenne** (chantier 0.22, lot 9).
 *
 * Une note de colle est la somme des rubriques (plan § 4), sur le barème de
 * la grille de sa matière — 20 le plus souvent, pas toujours. **La moyenne
 * de colles se prend sur 20** : chaque note ramenée à 20, à poids égaux. Un
 * absent sort du numérateur et du dénominateur (règle 5 des DS) : il n'a pas
 * zéro, il n'a pas de note.
 *
 * Rien n'est stocké : la moyenne se calcule ici, pour la fiche, l'écran
 * *Colles* et le devoir « Colles », qui doivent tous dire le même chiffre.
 */
export interface ColleDeSuivi {
  id: string;
  /** Le jour de la colle, `AAAA-MM-JJ`. */
  jour: string;
  colleur: string | null;
  colleurId: string | null;
  absent: boolean;
  /** La somme des rubriques ; nulle pour un absent. */
  note: number | null;
  bareme: number;
  observations: string | null;
}

export interface MatiereDeColles {
  matiereId: string;
  matiere: string;
  colles: ColleDeSuivi[];
  /** Sur 20 ; nulle sans colle notée. */
  moyenne: number | null;
}

const auCentieme = (n: number) => Math.round(n * 100) / 100;

/** La moyenne sur 20 de colles notées — absents et barèmes nuls écartés. Pure. */
export function moyenneDeColles(colles: Array<{ note: number | null; bareme: number; absent: boolean }>): number | null {
  const notees = colles.filter((c) => !c.absent && c.note !== null && c.bareme > 0);
  if (!notees.length) return null;
  return auCentieme(notees.reduce((s, c) => s + ((c.note as number) / c.bareme) * 20, 0) / notees.length);
}

/** Les colles comprises entre deux jours (inclus) — un trimestre. Pure. */
export function collesEntre<T extends { jour: string }>(colles: T[], du: string, au: string): T[] {
  return colles.filter((c) => c.jour >= du && c.jour <= au);
}

/**
 * **Les colles évaluées de ces élèves**, une année, par élève puis matière.
 *
 * L'évaluation retrouve sa séance par le créneau et la semaine : c'est elle
 * qui dit le jour, la matière et le colleur. La note se somme ici, le barème
 * se lit dans la grille de la matière.
 */
export async function collesDesEleves(base: Base, { annee, eleveIds }: { annee: string; eleveIds: string[] }): Promise<Map<string, MatiereDeColles[]>> {
  const resultat = new Map<string, MatiereDeColles[]>();
  if (!eleveIds.length) return resultat;

  const lignes = await base
    .selectDistinctOn([collesEvaluations.id], {
      id: collesEvaluations.id,
      eleveId: collesEvaluations.eleveId,
      absent: collesEvaluations.absent,
      observations: collesEvaluations.observations,
      debut: seances.debut,
      matiereId: seances.matiereId,
      matiere: matieres.nom,
      colleurId: seances.colleurId,
      colleurNom: personnes.nom,
      colleurPrenom: personnes.prenom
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
    .where(and(inArray(collesEvaluations.eleveId, eleveIds), eq(seances.annee, annee)))
    .orderBy(asc(collesEvaluations.id), asc(seances.debut));

  if (!lignes.length) return resultat;

  const [lesNotes, grille] = await Promise.all([
    base
      .select({ evaluationId: collesEvaluationsNotes.evaluationId, somme: sql<string>`sum(${collesEvaluationsNotes.note})` })
      .from(collesEvaluationsNotes)
      .where(inArray(collesEvaluationsNotes.evaluationId, lignes.map((l) => l.id)))
      .groupBy(collesEvaluationsNotes.evaluationId),
    base
      .select({ matiereId: grilleColles.matiereId, bareme: sql<string>`sum(${grilleColles.maximum})` })
      .from(grilleColles)
      .where(eq(grilleColles.annee, annee))
      .groupBy(grilleColles.matiereId)
  ]);
  const somme = new Map(lesNotes.map((n) => [n.evaluationId, Number(n.somme)]));
  const bareme = new Map(grille.map((g) => [g.matiereId, Number(g.bareme)]));

  for (const l of lignes.sort((a, b) => a.debut.localeCompare(b.debut))) {
    if (!l.matiereId) continue;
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
      colleurId: l.colleurId,
      absent: l.absent,
      note: l.absent ? null : auCentieme(somme.get(l.id) ?? 0),
      bareme: bareme.get(l.matiereId) ?? 0,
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
