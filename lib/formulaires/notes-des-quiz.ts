/**
 * **Les notes des quiz, sur la fiche** (chantier 0.68) — recueillies au SIS,
 * elles se lisent à part : ni moyenne, ni bulletin, comme les simulations
 * (Sadik, 17 nov. 2026). Depuis 0.68.2, l'élève lit sa note dès sa copie
 * rendue (« une fois le quiz terminé ») ; le détail suit la correction.
 */
import { sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';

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

export async function quizDesEleves(base: Base, { annee, eleveIds }: { annee: string; eleveIds: string[]; pourLEleve: boolean }, _maintenant: Date): Promise<Map<string, QuizDeFiche[]>> {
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
    // La note d'un quiz se lit dès la copie rendue, par l'élève comme par qui suit la classe (0.68.2).
    const personneId = l.personne_id as string;
    resultat.set(personneId, [
      ...(resultat.get(personneId) ?? []),
      { id: l.id as string, titre: l.titre as string, matiereId: (l.matiere_id as string | null) ?? null, matiere: (l.matiere as string | null) ?? null, note: l.note === null ? null : Number(l.note), le: new Date(l.soumise_le as string).toISOString().slice(0, 10) }
    ]);
  }
  return resultat;
}
