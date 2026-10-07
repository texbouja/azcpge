/**
 * **L'agenda de l'horloge** (chantier 0.10.6) — les actions que personne ne
 * déclenche, à leur heure murale du centre, chaque jour. Le métronome de la
 * machine (`azcpge-horloge`) frappe toutes les cinq minutes ; l'horloge
 * (`battre`) fait passer ce qui est échu.
 *
 * Une échéance qui ne fait que changer un état n'a rien à faire ici : elle
 * est une règle, évaluée à la lecture et à l'écriture.
 */
import type { ContexteDeTache } from '@/lib/taches/contexte';

export interface TacheDeLHorloge {
  nom: string;
  /** Heure murale du centre, `HH:MM`. */
  chaqueJour: string;
  executer: (ctx: ContexteDeTache) => Promise<number>;
}

export const AGENDA: TacheDeLHorloge[] = [];
