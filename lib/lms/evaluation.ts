import { and, eq, inArray, notInArray, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { collesEvaluations, collesEvaluationsNotes, collesGrillesChoisies, presences } from '@/db/schema';
import { laGrilleDeLaColle, type Rubrique } from '@/lib/sis/grilles-de-colle';
import { lundiDe } from '@/lib/sis/colles-dates';
import { jourDecale } from '@/lib/sis/recurrence';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **L'évaluation d'une colle** (chantier 0.22, lot 7) — une par élève : son
 * absence, ou une note par rubrique de la grille de la colle, et les
 * observations du colleur. **La note de la colle est la somme des rubriques**
 * (plan § 4) : elle se calcule ici, rien ne la stocke.
 *
 * **Un brouillon, puis un acte** (Sadik, 30 sept.) : la fiche s'enregistre
 * au fil de la saisie, même à moitié remplie ; elle n'a de **note** qu'entière
 * — une somme de rubriques à moitié remplies ne serait la note de rien. La
 * clôture, elle, exige chaque fiche entière.
 *
 * **L'absence n'est pas une évaluation** (Sadik, 30 sept.) : c'est l'appel de
 * la séance de colle, dans *Absences* du SIS, où elle se justifie et se
 * compte. L'évaluation la lit ; elle ne l'écrit pas à part (l'erreur que
 * 0.04 avait retirée de la saisie des DS).
 */
export type { Rubrique };

export interface EvaluationLue {
  eleveId: string;
  observations: string | null;
  /** Rubrique → note. */
  notes: Record<string, number>;
}

export type LectureDEvaluations =
  | { ok: true; creneauId: string; semaine: string; evaluations: EvaluationLue[] }
  | { ok: false; error: string; champ: string; eleveId?: string };

const OBSERVATIONS_MAX = 4_000;
const EVALUATIONS_MAX = 12;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

/** **Par quarts de point** (Sadik, 30 sept.) : 2 ; 2,25 ; 2,5 ; 2,75 — rien en dehors. */
export const auQuart = (n: number) => Number.isFinite(n) && Math.abs(Math.round(n * 4) - n * 4) < 1e-9;

/** Ce qui se lit d'un envoi d'évaluations, rapporté à la grille de la matière. Pur. */
export function lireLesEvaluations(corps: Record<string, unknown>, grille: Rubrique[]): LectureDEvaluations {
  const creneauId = typeof corps.creneauId === 'string' ? corps.creneauId.trim().slice(0, 100) : '';
  if (!creneauId) return { ok: false, error: 'creneau_manquant', champ: 'creneauId' };
  const semaine = typeof corps.semaine === 'string' ? corps.semaine : '';
  if (!JOUR.test(semaine) || lundiDe(semaine) !== semaine) return { ok: false, error: 'semaine_invalide', champ: 'semaine' };
  const brutes = Array.isArray(corps.evaluations) ? corps.evaluations : [];
  if (brutes.length > EVALUATIONS_MAX) return { ok: false, error: 'trop_d_evaluations', champ: 'evaluations' };

  const evaluations: EvaluationLue[] = [];
  for (const b of brutes) {
    const e = (b ?? {}) as Record<string, unknown>;
    const eleveId = typeof e.eleveId === 'string' ? e.eleveId.trim() : '';
    if (!eleveId) return { ok: false, error: 'eleve_manquant', champ: 'evaluations' };
    if (evaluations.some((x) => x.eleveId === eleveId)) return { ok: false, error: 'eleve_en_double', champ: 'evaluations', eleveId };
    const observations = typeof e.observations === 'string' ? e.observations.slice(0, OBSERVATIONS_MAX).trim() || null : null;
    const brutesNotes = (e.notes ?? {}) as Record<string, unknown>;
    if (Object.keys(brutesNotes).some((id) => !grille.some((r) => r.id === id))) return { ok: false, error: 'rubrique_inconnue', champ: 'notes', eleveId };
    const notes: Record<string, number> = {};
    for (const r of grille) {
      const v = brutesNotes[r.id];
      // Une rubrique pas encore notée : le brouillon la laisse vide.
      if (v === undefined || v === null || v === '') continue;
      if (typeof v !== 'number' || !Number.isFinite(v)) return { ok: false, error: 'note_hors_bareme', champ: 'notes', eleveId };
      if (v < 0 || v > r.maximum || !auQuart(v)) return { ok: false, error: 'note_hors_bareme', champ: 'notes', eleveId };
      notes[r.id] = v;
    }
    evaluations.push({ eleveId, observations, notes });
  }
  return { ok: true, creneauId, semaine, evaluations };
}

/** Toutes les rubriques de la grille notées. Pure. */
export const estEntiere = (notes: Record<string, number>, grille: Rubrique[]) => grille.length > 0 && grille.every((r) => typeof notes[r.id] === 'number');

/** La note de la colle : la somme des rubriques — nulle pour un absent ou une fiche pas encore entière. Pure. */
export function noteDe(e: { absent: boolean; notes: Record<string, number> }, grille: Rubrique[]): number | null {
  if (e.absent || !estEntiere(e.notes, grille)) return null;
  return Math.round(grille.reduce((somme, r) => somme + (e.notes[r.id] ?? 0), 0) * 100) / 100;
}

/** Le barème entier : la somme des maximums. */
export const baremeDe = (grille: Rubrique[]) => Math.round(grille.reduce((s, r) => s + r.maximum, 0) * 100) / 100;

const minute = (h: string) => h.replace(' ', 'T').slice(0, 16);

/**
 * **Le délai de clôture est suspendu** (Sadik, 15 oct. 2026) : les colleurs
 * qui ont tenu leurs premières colles hors de la plateforme y saisissent les
 * colles passées ; l'évaluation reste ouverte jusqu'à ce que son colleur la
 * close. Il revient une fois les données rapatriées — `true`, et c'est tout.
 */
export const DELAI_DE_CLOTURE_ACTIF = false;

/** Le délai de clôture : 24 h après la fin du créneau, en heure murale. Pure. */
export function echeanceDeLEvaluation(fin: string): string {
  const f = minute(fin);
  return `${jourDecale(f.slice(0, 10), 1)}T${f.slice(11, 16)}`;
}

export type EtatDEvaluation = 'a_venir' | 'ouverte' | 'close';

/**
 * **L'évaluation d'une colle** (Sadik, 30 sept.) s'ouvre au début du créneau,
 * à l'heure murale du centre ; le colleur la clôt une fois le rapport
 * complété ; 24 h après la fin du créneau, elle se ferme d'elle-même — tant
 * que le délai est actif (`DELAI_DE_CLOTURE_ACTIF`). Les
 * heures sont murales ; seule leur écriture diffère (`T` ou espace,
 * secondes ou non). Pure.
 */
export function etatDeLEvaluation(debut: string, fin: string, maintenant: string, close: boolean): EtatDEvaluation {
  if (minute(maintenant) < minute(debut)) return 'a_venir';
  if (close || (DELAI_DE_CLOTURE_ACTIF && minute(maintenant) >= echeanceDeLEvaluation(fin))) return 'close';
  return 'ouverte';
}

/**
 * **Un rapport à envoyer** : l'évaluation n'est jamais partie, ou elle a
 * changé depuis. Pure.
 */
export function rapportAEnvoyer(e: { rapportEnvoyeLe: Date | null; modifieLe: Date | null; creeLe: Date }): boolean {
  if (!e.rapportEnvoyeLe) return true;
  return (e.modifieLe ?? e.creeLe) > e.rapportEnvoyeLe;
}

/** Les rubriques de la grille de la colle (0.22.12), dans leur ordre. */
export async function laGrille(base: Base, colle: { creneauId: string; semaine: string; matiereId: string | null; annee: string }): Promise<Rubrique[]> {
  return (await laGrilleDeLaColle(base, colle)).grille?.rubriques ?? [];
}

/** Les absents de la séance, par son appel. */
export async function absentsDeLaSeance(base: Base, seanceId: string): Promise<Set<string>> {
  // Et ceux de ses séances sœurs — même créneau, même heure : un rattrapage de plusieurs classes
  // a une séance par classe, l'absence se tient sur celle de l'élève (0.22.16, lot 4).
  const lignes = await base
    .select({ personneId: presences.personneId })
    .from(presences)
    .where(
      and(
        eq(presences.presence, 'absent'),
        sql`${presences.seanceId} IN (SELECT s2.id FROM seances s1 JOIN seances s2 ON s2.id = s1.id OR (s2.creneau_colle_id = s1.creneau_colle_id AND s2.debut = s1.debut) WHERE s1.id = ${seanceId})`
      )
    );
  return new Set(lignes.map((l) => l.personneId));
}

/**
 * Les évaluations de la colle, élève par élève, leurs notes lues en nombres,
 * et l'absence lue à l'appel de la séance.
 */
export async function lesEvaluations(base: Base, creneauId: string, semaine: string, seanceId?: string) {
  const evaluations = await base
    .select()
    .from(collesEvaluations)
    .where(and(eq(collesEvaluations.creneauId, creneauId), eq(collesEvaluations.semaine, semaine)));
  const notes = evaluations.length
    ? await base.select().from(collesEvaluationsNotes).where(inArray(collesEvaluationsNotes.evaluationId, evaluations.map((e) => e.id)))
    : [];
  const absents = seanceId ? await absentsDeLaSeance(base, seanceId) : new Set<string>();
  return evaluations.map((e) => ({
    ...e,
    absent: absents.has(e.eleveId),
    notes: Object.fromEntries(notes.filter((n) => n.evaluationId === e.id).map((n) => [n.rubriqueId, Number(n.note)]))
  }));
}

/**
 * Écrit l'évaluation d'un élève : la ligne, puis ses notes, remplacées d'un
 * bloc. **Vidée** — ni note ni observation —, la fiche se retire (0.22.18) :
 * c'est ainsi qu'on ôte une fiche posée par erreur.
 */
export async function ecrireLEvaluation(base: Base, creneauId: string, semaine: string, e: EvaluationLue, auteur: string): Promise<void> {
  await base.transaction(async (tx) => {
    const [avant] = await tx
      .select({ id: collesEvaluations.id })
      .from(collesEvaluations)
      .where(and(eq(collesEvaluations.creneauId, creneauId), eq(collesEvaluations.semaine, semaine), eq(collesEvaluations.eleveId, e.eleveId)))
      .limit(1);
    if (!Object.keys(e.notes).length && !e.observations) {
      if (avant) await tx.delete(collesEvaluations).where(eq(collesEvaluations.id, avant.id));
      return;
    }
    const id = avant?.id ?? crypto.randomUUID();
    if (avant) {
      await tx.update(collesEvaluations).set({ observations: e.observations, auteur, modifieLe: new Date() }).where(eq(collesEvaluations.id, id));
      await tx.delete(collesEvaluationsNotes).where(eq(collesEvaluationsNotes.evaluationId, id));
    } else {
      await tx.insert(collesEvaluations).values({ id, creneauId, semaine, eleveId: e.eleveId, observations: e.observations, auteur });
    }
    const notes = Object.entries(e.notes);
    if (notes.length) await tx.insert(collesEvaluationsNotes).values(notes.map(([rubriqueId, note]) => ({ evaluationId: id, rubriqueId, note: note.toFixed(2) })));
  });
}

/**
 * **La grille d'une colle, posée** (0.22.12) — à sa première fiche, ou quand
 * son colleur en change. Les notes déjà saisies sur une autre grille
 * s'effacent : elles ne sont la note de rien dans celle-ci.
 */
export async function poserLaGrille(base: Base, creneauId: string, semaine: string, grilleId: string, rubriques: string[]): Promise<void> {
  await base.transaction(async (tx) => {
    await tx
      .insert(collesGrillesChoisies)
      .values({ creneauId, semaine, grilleId })
      .onConflictDoUpdate({ target: [collesGrillesChoisies.creneauId, collesGrillesChoisies.semaine], set: { grilleId } });
    const fiches = await tx
      .select({ id: collesEvaluations.id })
      .from(collesEvaluations)
      .where(and(eq(collesEvaluations.creneauId, creneauId), eq(collesEvaluations.semaine, semaine)));
    if (!fiches.length) return;
    await tx
      .delete(collesEvaluationsNotes)
      .where(
        and(
          inArray(collesEvaluationsNotes.evaluationId, fiches.map((f) => f.id)),
          rubriques.length ? notInArray(collesEvaluationsNotes.rubriqueId, rubriques) : undefined
        )
      );
  });
}
