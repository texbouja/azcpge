/**
 * **Les cours ouverts aux quiz** (chantier 0.68.2) — le professeur les ouvre,
 * un à un, dans *Paramètres › LMS* (Sadik, 18 nov. 2026 : « laisser le prof
 * l'activer intentionnellement »). Une activité, elle, porte sa case
 * (`cohortes.quiz`).
 */
import { and, eq } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { cohortes, lmsQuizCours } from '@/db/schema';

type Base = ReturnType<typeof baseSis>;

/** `classe|matière`, la clé d'un cours. */
export const cleDuCours = (c: { classeId: string; matiereId: string }) => `${c.classeId}|${c.matiereId}`;

/** Les cours de l'année ouverts aux quiz, en clés. */
export async function coursOuvertsAuxQuiz(base: Base, annee: string): Promise<string[]> {
  const lignes = await base.select({ classeId: lmsQuizCours.classeId, matiereId: lmsQuizCours.matiereId }).from(lmsQuizCours).where(eq(lmsQuizCours.annee, annee));
  return lignes.map(cleDuCours);
}

/** Ouvrir un cours aux quiz, ou le refermer. Les quiz déjà écrits restent ; seule la rubrique se ferme. */
export async function ouvrirAuxQuiz(base: Base, c: { annee: string; classeId: string; matiereId: string }, ouvert: boolean, par: string): Promise<void> {
  if (ouvert) {
    await base.insert(lmsQuizCours).values({ ...c, ouvertPar: par.toLowerCase() }).onConflictDoNothing();
  } else {
    await base.delete(lmsQuizCours).where(and(eq(lmsQuizCours.annee, c.annee), eq(lmsQuizCours.classeId, c.classeId), eq(lmsQuizCours.matiereId, c.matiereId)));
  }
}

/** Ce cours, cette activité, sont-ils ouverts aux quiz ? Le serveur le demande avant d'écrire un quiz. */
export async function ouvertAuxQuiz(base: Base, ou: { annee: string; classeId: string; matiereId: string } | { cohorteId: string }): Promise<boolean> {
  if ('cohorteId' in ou) {
    const [k] = await base.select({ quiz: cohortes.quiz }).from(cohortes).where(eq(cohortes.id, ou.cohorteId)).limit(1);
    return !!k?.quiz;
  }
  const [l] = await base
    .select({ annee: lmsQuizCours.annee })
    .from(lmsQuizCours)
    .where(and(eq(lmsQuizCours.annee, ou.annee), eq(lmsQuizCours.classeId, ou.classeId), eq(lmsQuizCours.matiereId, ou.matiereId)))
    .limit(1);
  return !!l;
}
