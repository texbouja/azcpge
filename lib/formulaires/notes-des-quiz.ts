/**
 * **Les notes des quiz, sur la fiche** (chantier 0.68) — recueillies au SIS,
 * elles se lisent à part : ni moyenne, ni bulletin, comme les simulations
 * (Sadik, 17 nov. 2026). L'élève ne lit une note que lorsque la correction
 * lui est due ; qui suit la classe les lit toutes.
 */
import { sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { correctionDue, etatDOuverture, type MomentDeCorrection } from '@/lib/formulaires/en-base';

type Base = ReturnType<typeof baseSis>;

export interface QuizDeFiche {
  id: string;
  titre: string;
  matiereId: string | null;
  matiere: string | null;
  note: number | null;
  /** Le jour de la réponse, à l'heure de la base (`AAAA-MM-JJ`). */
  le: string;
}

export async function quizDesEleves(base: Base, { annee, eleveIds, pourLEleve }: { annee: string; eleveIds: string[]; pourLEleve: boolean }, maintenant: Date): Promise<Map<string, QuizDeFiche[]>> {
  const resultat = new Map<string, QuizDeFiche[]>();
  if (!eleveIds.length) return resultat;
  const lignes = (await base.execute(sql`
    SELECT f.id, f.titre, f.correction, f.matiere_id, f.publie_le, f.retire_le, f.ouvre_le, f.ferme_le, m.nom AS matiere,
           r.personne_id, r.note, r.soumise_le
      FROM formulaires_reponses r
      JOIN formulaires f ON f.id = r.formulaire_id
      LEFT JOIN matieres m ON m.id = f.matiere_id
     WHERE f.nature = 'quiz' AND f.annee = ${annee} AND f.retire_le IS NULL
       AND r.personne_id IN ${eleveIds}
     ORDER BY r.soumise_le
  `)) as unknown as Array<Record<string, unknown>>;
  for (const l of lignes) {
    const d = (x: unknown) => (x ? new Date(x as string) : null);
    const etat = etatDOuverture({ publieLe: d(l.publie_le), retireLe: null, ouvreLe: d(l.ouvre_le), fermeLe: d(l.ferme_le) }, maintenant);
    const due = correctionDue({ nature: 'quiz', correction: l.correction as MomentDeCorrection }, etat, true);
    if (pourLEleve && !due) continue;
    const personneId = l.personne_id as string;
    resultat.set(personneId, [
      ...(resultat.get(personneId) ?? []),
      { id: l.id as string, titre: l.titre as string, matiereId: (l.matiere_id as string | null) ?? null, matiere: (l.matiere as string | null) ?? null, note: l.note === null ? null : Number(l.note), le: new Date(l.soumise_le as string).toISOString().slice(0, 10) }
    ]);
  }
  return resultat;
}
