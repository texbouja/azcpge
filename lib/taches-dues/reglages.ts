/**
 * **Les heures des rappels**, que *Mes tâches* suit aussi (0.29) : le délai
 * qui rend un appel réclamable est celui qui le met en retard dans la liste,
 * l'heure du rappel du cahier est celle de son échéance. Lues une fois, ici.
 */
import { ECHEANCE } from '@/lib/lms/rapports-rappel';
import type { Sql } from 'postgres';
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

/**
 * **La mise en service du centre** (0107) : un jour mural, ou rien. Les
 * rappels et *Mes tâches* ne réclament rien d'antérieur — avant le
 * lancement, les professeurs n'avaient pas d'accès (Sadik, 4 oct.).
 */
export async function miseEnServiceDe(sql: Sql): Promise<string | null> {
  const [l] = await sql`SELECT valeur FROM parametres WHERE cle = 'mise_en_service'`;
  const jour = String(l?.valeur ?? '');
  return /^\d{4}-\d{2}-\d{2}$/.test(jour) ? jour : null;
}

/** La plus tardive de deux bornes murales ; la mise en service se compare à minuit. Pur. */
export function apresLaMiseEnService(borne: string, miseEnService: string | null): string {
  const seuil = miseEnService ? `${miseEnService} 00:00:00` : null;
  return seuil && seuil > borne ? seuil : borne;
}
