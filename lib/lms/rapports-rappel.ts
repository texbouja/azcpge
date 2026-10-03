/**
 * **Le rappel des rapports de colle** (chantier 0.22.2, lot 5) — dans la voie
 * de fin de semaine, le colleur rend ses rapports complets avant le samedi
 * 14 h ; passé ce délai, un rappel, une fois par semaine.
 *
 * Le samedi à partir de l'heure dite, et le dimanche entier : une panne du
 * samedi ne fait pas sauter le rappel. Jamais un autre jour.
 *
 * **Pur** : `maintenant` et `fuseau` se passent en argument — aucune horloge
 * de machine, aucun fuseau emprunté.
 */
import { heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { rangDuJour } from '@/lib/sis/recurrence';
import { lundiDe } from '@/lib/sis/colles-dates';

export const SAMEDI = 5;
export const DIMANCHE = 6;
/** L'échéance des rapports complets (Sadik, 3 oct.). */
export const ECHEANCE = '14:00';

export function momentDuRappel(maintenant: Date, fuseau: string, heure = ECHEANCE): { moment: boolean; semaine: string } {
  const aujourdhui = jourDuCentre(maintenant, fuseau);
  const rang = rangDuJour(aujourdhui);
  const moment = (rang === SAMEDI && heureMuraleDuCentre(maintenant, fuseau).slice(11, 16) >= heure) || rang === DIMANCHE;
  return { moment, semaine: lundiDe(aujourdhui) };
}

/** Le courrier : court — il se lit sur l'écran verrouillé d'un téléphone. Pur. */
export function courrierDuRappel(rapports: number, semaine: string, lien: string): { sujet: string; corps: string } {
  const jj = `${semaine.slice(8, 10)}/${semaine.slice(5, 7)}`;
  return {
    sujet: `Rapports de colle — semaine du ${jj}`,
    corps: `${rapports} rapport${rapports > 1 ? 's' : ''} de colle attend${rapports > 1 ? 'ent' : ''} d’être rendu${rapports > 1 ? 's' : ''} complet${rapports > 1 ? 's' : ''} : énoncés et PDF aux élèves.\n\n${lien}`
  };
}
