/**
 * **Des colonnes du colloscope aux semaines de l'année** (chantier 0.22, lot 4).
 *
 * Le colloscope est une table sans dates : une colonne par semaine du cycle.
 * Les dates se **calculent**, elles ne s'écrivent pas — changer les vacances
 * ou la fenêtre déplace toutes les colles d'un coup.
 *
 * **L'Agenda fait foi** (Sadik, 26 sept.) :
 * - les semaines de colle sont celles de la fenêtre, **moins celles que des
 *   vacances couvrent entièrement** du lundi au samedi ;
 * - la première colonne va à la première semaine, puis on avance d'une colonne
 *   par semaine comptée, **modulo** le nombre de colonnes : des vacances ne
 *   remettent rien à zéro ;
 * - un jour de vacances isolé — un férié posé en vacances d'un jour — laisse
 *   la semaine compter : la colle de ce jour-là n'a pas lieu, et le staff la
 *   rattrape.
 *
 * Tout est en **jours muraux** `YYYY-MM-DD` : aucune date ne devient un
 * instant, aucun fuseau n'intervient.
 */
import { jourDecale, rangDuJour } from '@/lib/sis/recurrence';

/** Un intervalle de jours, bornes comprises. */
export interface Intervalle {
  debut: string;
  fin: string;
}

export interface SemaineDeColle {
  /** Le lundi de la semaine. */
  lundi: string;
  /** La colonne du colloscope qui s'y joue, de 1 à N. */
  colonne: number;
}

/** Le lundi de la semaine d'un jour. */
export function lundiDe(jour: string): string {
  return jourDecale(jour, -rangDuJour(jour));
}

/** Le jour d'une colle : le lundi de sa semaine, décalé de son jour (1 = lundi … 7 = dimanche). */
export function jourDeLaColle(lundi: string, jour: number): string {
  return jourDecale(lundi, jour - 1);
}

export function estEnVacances(jour: string, vacances: Intervalle[]): boolean {
  return vacances.some((v) => v.debut <= jour && jour <= v.fin);
}

/** Des vacances couvrent-elles tous les jours ouvrés, du lundi au samedi ? */
function semaineRetiree(lundi: string, vacances: Intervalle[]): boolean {
  for (let i = 0; i < 6; i++) if (!estEnVacances(jourDecale(lundi, i), vacances)) return false;
  return true;
}

/**
 * **Les semaines de colle d'une classe**, chacune avec sa colonne.
 *
 * `colonnes` : le nombre de colonnes du cycle (10 en MP, 8 en MPSI). La
 * première semaine est celle qui contient le début de la fenêtre, la dernière
 * celle qui en contient la fin.
 */
export function semainesDeColle(fenetre: Intervalle, vacances: Intervalle[], colonnes: number): SemaineDeColle[] {
  if (colonnes < 1 || fenetre.fin < fenetre.debut) return [];

  const semaines: SemaineDeColle[] = [];
  let rang = 0;

  for (let lundi = lundiDe(fenetre.debut); lundi <= fenetre.fin; lundi = jourDecale(lundi, 7)) {
    if (semaineRetiree(lundi, vacances)) continue;
    semaines.push({ lundi, colonne: (rang % colonnes) + 1 });
    rang++;
  }

  return semaines;
}

export type EtatDeLaColle = 'a_lieu' | 'en_vacances' | 'hors_fenetre';

/**
 * **Ce qu'il advient d'une colle** d'une semaine comptée, un jour donné : elle
 * a lieu, elle tombe dans des vacances (à rattraper), ou elle sort de la
 * fenêtre (première ou dernière semaine entamée).
 */
export function etatDeLaColle(jour: string, fenetre: Intervalle, vacances: Intervalle[]): EtatDeLaColle {
  if (jour < fenetre.debut || jour > fenetre.fin) return 'hors_fenetre';
  return estEnVacances(jour, vacances) ? 'en_vacances' : 'a_lieu';
}
