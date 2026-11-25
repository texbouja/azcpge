/**
 * **Les grilles de colle** (chantier 0.22.12) — une matière peut en avoir
 * plusieurs, une par type de colle ; une colle note avec l'une d'elles.
 *
 * La grille d'une colle : son choix (posé à sa première fiche) ; à défaut,
 * celui de la semaine précédente du même créneau ; à défaut, la grille par
 * défaut de la matière.
 */
import { and, asc, desc, eq, inArray, lt } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { collesGrilles, collesGrillesChoisies, grilleColles } from '@/db/schema';

type Base = PostgresJsDatabase<typeof schema>;

export interface Rubrique {
  id: string;
  libelle: string;
  maximum: number;
}

export interface Grille {
  id: string;
  nom: string | null;
  parDefaut: boolean;
  /** Retirée (0.22.19) : hors du choix, gardée par les colles qui l'ont posée. */
  retiree?: boolean;
  rubriques: Rubrique[];
}

/** Les rubriques de ces grilles, par grille, dans leur ordre. */
export async function rubriquesDes(base: Pick<Base, 'select'>, grilleIds: string[]): Promise<Map<string, Rubrique[]>> {
  const parGrille = new Map<string, Rubrique[]>(grilleIds.map((id) => [id, []]));
  if (!grilleIds.length) return parGrille;
  const lignes = await base
    .select({ id: grilleColles.id, grilleId: grilleColles.grilleId, libelle: grilleColles.libelle, maximum: grilleColles.maximum })
    .from(grilleColles)
    .where(inArray(grilleColles.grilleId, grilleIds))
    .orderBy(asc(grilleColles.rang));
  for (const l of lignes) parGrille.get(l.grilleId as string)?.push({ id: l.id, libelle: l.libelle, maximum: Number(l.maximum) });
  return parGrille;
}

/**
 * Les grilles d'une matière pour l'année : la grille par défaut d'abord, puis
 * de la plus ancienne à la plus récente. Les retirées (0.22.19) en sont, pour
 * qu'une colle retrouve la sienne : `retiree` les dit.
 */
export async function lesGrilles(base: Base, matiereId: string | null, annee: string): Promise<Grille[]> {
  if (!matiereId) return [];
  const grilles = await base
    .select({ id: collesGrilles.id, nom: collesGrilles.nom, parDefaut: collesGrilles.parDefaut, retireeLe: collesGrilles.retireeLe })
    .from(collesGrilles)
    .where(and(eq(collesGrilles.matiereId, matiereId), eq(collesGrilles.annee, annee)))
    .orderBy(desc(collesGrilles.parDefaut), asc(collesGrilles.creeLe), asc(collesGrilles.id));
  const rubriques = await rubriquesDes(base, grilles.map((g) => g.id));
  return grilles.map(({ retireeLe, ...g }) => ({ ...g, retiree: retireeLe !== null, rubriques: rubriques.get(g.id) ?? [] }));
}

/**
 * **La grille d'une colle**, parmi celles de sa matière, et si elle est
 * choisie (posée) ou seulement proposée.
 */
export async function laGrilleDeLaColle(
  base: Base,
  colle: { creneauId: string; semaine: string; matiereId: string | null; annee: string }
): Promise<{ grilles: Grille[]; grille: Grille | null; choisie: boolean }> {
  const toutes = await lesGrilles(base, colle.matiereId, colle.annee);
  // Le choix ne propose pas une grille retirée ; une colle qui l'a posée la garde.
  const grilles = toutes.filter((g) => !g.retiree);
  if (!toutes.length) return { grilles, grille: null, choisie: false };
  const [choix] = await base
    .select({ grilleId: collesGrillesChoisies.grilleId })
    .from(collesGrillesChoisies)
    .where(and(eq(collesGrillesChoisies.creneauId, colle.creneauId), eq(collesGrillesChoisies.semaine, colle.semaine)))
    .limit(1);
  const choisie = choix && toutes.find((g) => g.id === choix.grilleId);
  if (choisie) return { grilles: choisie.retiree ? [...grilles, choisie] : grilles, grille: choisie, choisie: true };
  const [precedent] = await base
    .select({ grilleId: collesGrillesChoisies.grilleId })
    .from(collesGrillesChoisies)
    .where(and(eq(collesGrillesChoisies.creneauId, colle.creneauId), lt(collesGrillesChoisies.semaine, colle.semaine)))
    .orderBy(desc(collesGrillesChoisies.semaine))
    .limit(1);
  const proposee = (precedent && grilles.find((g) => g.id === precedent.grilleId)) ?? grilles[0] ?? null;
  return { grilles, grille: proposee, choisie: false };
}

/**
 * **Les grilles de plusieurs colles d'un coup** — rapports et relevés : par
 * `créneau|semaine`, les rubriques de la grille posée, ou de la grille par
 * défaut de la matière pour une colle qui n'en a pas posé.
 */
export async function grillesDesColles(
  base: Base,
  colles: Array<{ creneauId: string; semaine: string; matiereId: string | null; annee: string }>
): Promise<Map<string, Rubrique[]>> {
  const resultat = new Map<string, Rubrique[]>();
  if (!colles.length) return resultat;
  const [choix, defauts] = await Promise.all([
    base
      .select({ creneauId: collesGrillesChoisies.creneauId, semaine: collesGrillesChoisies.semaine, grilleId: collesGrillesChoisies.grilleId })
      .from(collesGrillesChoisies)
      .where(inArray(collesGrillesChoisies.creneauId, [...new Set(colles.map((c) => c.creneauId))])),
    base
      .select({ id: collesGrilles.id, annee: collesGrilles.annee, matiereId: collesGrilles.matiereId })
      .from(collesGrilles)
      .where(and(inArray(collesGrilles.annee, [...new Set(colles.map((c) => c.annee))]), eq(collesGrilles.parDefaut, true)))
  ]);
  const posee = new Map(choix.map((c) => [`${c.creneauId}|${c.semaine}`, c.grilleId]));
  const parDefaut = new Map(defauts.map((d) => [`${d.annee}|${d.matiereId}`, d.id]));
  const grilleDe = (c: (typeof colles)[number]) => posee.get(`${c.creneauId}|${c.semaine}`) ?? parDefaut.get(`${c.annee}|${c.matiereId}`);
  const rubriques = await rubriquesDes(base, [...new Set(colles.map(grilleDe).filter((g): g is string => !!g))]);
  for (const c of colles) {
    const g = grilleDe(c);
    resultat.set(`${c.creneauId}|${c.semaine}`, (g && rubriques.get(g)) || []);
  }
  return resultat;
}
