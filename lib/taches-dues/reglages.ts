/**
 * **Les heures des rappels**, que *Mes tâches* suit aussi (0.29) : le délai
 * qui rend un appel réclamable est celui qui le met en retard dans la liste,
 * l'heure du rappel du cahier est celle de son échéance. Lues une fois, ici.
 */
import { ECHEANCE } from '@/lib/lms/rapports-rappel';
import type { Reglages } from '@/lib/taches-dues/liste';

/** Le délai avant de réclamer l'appel, et la fenêtre au-delà de laquelle le rappel renonce. */
export const DELAI_APPEL_MINUTES = Number(process.env.RAPPEL_DELAI_MINUTES ?? 30);
export const FENETRE_APPEL_HEURES = Number(process.env.RAPPEL_FENETRE_HEURES ?? 6);
/** L'heure murale du rappel du cahier, le soir ; celle du programme, le vendredi. */
export const HEURE_DU_SOIR = process.env.RAPPEL_CAHIER_HEURE ?? '19:00';

export const REGLAGES: Reglages = {
  delaiAppelMinutes: DELAI_APPEL_MINUTES,
  heureCahier: HEURE_DU_SOIR,
  heureProgramme: HEURE_DU_SOIR,
  heureRapports: ECHEANCE
};
