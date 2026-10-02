/**
 * **Le rappel du programme de colle** (chantier 0.28, lot 6) — le vendredi
 * soir, au professeur dont la classe a des colles de sa matière la semaine
 * suivante, et aucun programme posé pour elle. Un courrier par professeur,
 * une fois par semaine et par cours (`colles_programmes_rappels`).
 *
 * Le vendredi à partir de l'heure dite, et le samedi entier : une panne du
 * vendredi soir ne fait pas sauter le rappel. Jamais un autre jour.
 *
 * **Pur** : `maintenant` et `fuseau` se passent en argument — aucune horloge
 * de machine, aucun fuseau emprunté.
 */
import { heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { rangDuJour } from '@/lib/sis/recurrence';
import { semaineSuivante } from '@/lib/lms/programme-de-colle';

export interface CoursARappeler {
  classeId: string;
  matiereId: string;
  classe: string;
  matiere: string;
  email: string | null;
  /** Des colles de la matière dans la classe, la semaine visée. */
  aDesColles: boolean;
  aUnProgramme: boolean;
  rappelLe: Date | null;
}

export interface VerdictDuRappel {
  semaine: string;
  /** Faux hors du vendredi soir et du samedi : rien ne part. */
  moment: boolean;
  parDestinataire: Array<{ email: string; cours: CoursARappeler[] }>;
}

export const VENDREDI = 4;
export const SAMEDI = 5;

/** La semaine visée par le rappel, à cet instant. Pur. */
export function semaineDuRappel(maintenant: Date, fuseau: string): string {
  return semaineSuivante(jourDuCentre(maintenant, fuseau));
}

export function rappelsDuProgramme(cours: CoursARappeler[], { fuseau, maintenant, heure }: { fuseau: string; maintenant: Date; heure: string }): VerdictDuRappel {
  const aujourdhui = jourDuCentre(maintenant, fuseau);
  const rang = rangDuJour(aujourdhui);
  const moment = (rang === VENDREDI && heureMuraleDuCentre(maintenant, fuseau).slice(11, 16) >= heure) || rang === SAMEDI;
  const semaine = semaineSuivante(aujourdhui);
  const parDestinataire = new Map<string, CoursARappeler[]>();
  if (moment) {
    for (const c of cours) {
      if (!c.aDesColles || c.aUnProgramme || c.rappelLe || !c.email) continue;
      parDestinataire.set(c.email, [...(parDestinataire.get(c.email) ?? []), c]);
    }
  }
  return { semaine, moment, parDestinataire: [...parDestinataire].map(([email, cs]) => ({ email, cours: cs })) };
}

/** Le courrier : court — il se lit sur l'écran verrouillé d'un téléphone. Pur. */
export function courrierDuRappel(cours: CoursARappeler[], semaine: string, lien: string): { sujet: string; corps: string } {
  return {
    sujet: `Programme de colle à publier — semaine du ${semaine.slice(8, 10)}/${semaine.slice(5, 7)}`,
    corps: `${cours.map((c) => `${c.classe} — ${c.matiere}`).join('\n')}\n\n${lien}\n`
  };
}
