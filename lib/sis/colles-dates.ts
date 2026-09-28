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
export function semaineRetiree(lundi: string, vacances: Intervalle[]): boolean {
  for (let i = 0; i < 6; i++) if (!estEnVacances(jourDecale(lundi, i), vacances)) return false;
  return true;
}

/**
 * **Une semaine n'est dans une période que par ses jours ouvrés** (lundi à
 * samedi). Une période qui commence un dimanche ne fait pas compter la
 * semaine qui s'achève ce jour-là : elle aurait pris la première colonne sans
 * qu'aucune colle n'y ait lieu, et décalé toute la rotation.
 */
function ouvreDans(lundi: string, f: Intervalle): boolean {
  for (let i = 0; i < 6; i++) {
    const jour = jourDecale(lundi, i);
    if (f.debut <= jour && jour <= f.fin) return true;
  }
  return false;
}

/** Une fenêtre ou plusieurs — les périodes de colle d'une classe — dans l'ordre. */
const enListe = (f: Intervalle | Intervalle[]) =>
  (Array.isArray(f) ? f : [f]).filter((x) => x.debut <= x.fin).sort((a, b) => a.debut.localeCompare(b.debut));

/**
 * **Ce que chaque exclusion retire aux colles** (Sadik, 29 sept.).
 *
 * - une **vacance** ou une **concentration** : les semaines qu'elle couvre
 *   entières (lundi à samedi). Un jour férié d'un ou deux jours ne retire
 *   rien : la semaine garde ses colles, la rotation ne bouge pas, et la colle
 *   tombée ce jour-là passe « à rattraper » ;
 * - un **concours blanc** : **toute semaine qu'il touche**, samedi compris —
 *   les colles y sont déprogrammées, le concours porte ses propres oraux
 *   (programmés dans l'Agenda) ; la rotation reprend la semaine suivante.
 */
export function retraitsDeColle(periodes: Array<Intervalle & { type: string }>): Intervalle[] {
  const retraits: Intervalle[] = [];
  for (const p of periodes) {
    if (p.type !== 'concours') {
      retraits.push({ debut: p.debut, fin: p.fin });
      continue;
    }
    for (let lundi = lundiDe(p.debut); lundi <= p.fin; lundi = jourDecale(lundi, 7)) {
      retraits.push({ debut: lundi, fin: jourDecale(lundi, 6) });
    }
  }
  return retraits;
}

/**
 * **Les semaines de colle d'une classe**, chacune avec sa colonne.
 *
 * `fenetres` : ses périodes de colle (0.22, 27 sept.), une ou plusieurs ; la
 * rotation continue de l'une à l'autre. `retraits` : ce que rend
 * `retraitsDeColle` (vacances, concentrations, concours blancs). `colonnes` : le nombre de colonnes du cycle (10 en MP, 8 en
 * MPSI). La première semaine d'une période est celle qui contient son début,
 * la dernière celle qui contient sa fin.
 */
export function semainesDeColle(fenetres: Intervalle | Intervalle[], retraits: Intervalle[], colonnes: number): SemaineDeColle[] {
  if (colonnes < 1) return [];

  const semaines: SemaineDeColle[] = [];
  const vues = new Set<string>();

  for (const fenetre of enListe(fenetres)) {
    for (let lundi = lundiDe(fenetre.debut); lundi <= fenetre.fin; lundi = jourDecale(lundi, 7)) {
      if (vues.has(lundi) || !ouvreDans(lundi, fenetre) || semaineRetiree(lundi, retraits)) continue;
      vues.add(lundi);
      semaines.push({ lundi, colonne: (semaines.length % colonnes) + 1 });
    }
  }

  return semaines;
}

/**
 * **Les bornes saisies, ramenées à des semaines de colle** (Sadik, 27 sept.) :
 * le premier lundi à partir du début, le dernier samedi jusqu'à la fin. Une
 * saisie tombée un dimanche ou en milieu de semaine ne décale rien ; les
 * dates posées restent telles que l'utilisateur les a écrites.
 */
export function bornesOuvrees(bornes: Intervalle): Intervalle {
  const r = rangDuJour(bornes.debut);
  const f = rangDuJour(bornes.fin);
  return {
    debut: r === 0 ? bornes.debut : jourDecale(bornes.debut, 7 - r),
    // Samedi : tel quel ; dimanche : la veille ; lundi à vendredi : le samedi d'avant.
    fin: f === 5 ? bornes.fin : f === 6 ? jourDecale(bornes.fin, -1) : jourDecale(bornes.fin, -(f + 2))
  };
}

/**
 * **Les périodes de colle d'un niveau**, calculées de ses bornes : les
 * semaines entre le premier et le dernier jour, moins celles que vacances et
 * concentrations couvrent, un bloc par suite de semaines. Les bornes coupent
 * la première et la dernière semaine.
 */
export function periodesDeColle(saisies: Intervalle, retraits: Intervalle[]): Intervalle[] {
  const blocs: Intervalle[] = [];
  const bornes = bornesOuvrees(saisies);
  if (bornes.fin < bornes.debut) return blocs;

  let ouvert: Intervalle | null = null;
  for (let lundi = lundiDe(bornes.debut); lundi <= bornes.fin; lundi = jourDecale(lundi, 7)) {
    if (!ouvreDans(lundi, bornes)) continue;
    if (semaineRetiree(lundi, retraits)) {
      if (ouvert) blocs.push(ouvert);
      ouvert = null;
      continue;
    }
    const debut = lundi < bornes.debut ? bornes.debut : lundi;
    const dimanche = jourDecale(lundi, 6);
    const fin = dimanche > bornes.fin ? bornes.fin : dimanche;
    ouvert = ouvert ? { debut: ouvert.debut, fin } : { debut, fin };
  }
  if (ouvert) blocs.push(ouvert);

  return blocs;
}

export type EtatDeLaColle = 'a_lieu' | 'en_vacances' | 'hors_fenetre';

/**
 * **Ce qu'il advient d'une colle** d'une semaine comptée, un jour donné : elle
 * a lieu, elle tombe dans des vacances (à rattraper), ou elle sort de la
 * fenêtre (première ou dernière semaine entamée).
 */
export function etatDeLaColle(jour: string, fenetres: Intervalle | Intervalle[], retraits: Intervalle[]): EtatDeLaColle {
  if (!enListe(fenetres).some((f) => f.debut <= jour && jour <= f.fin)) return 'hors_fenetre';
  return estEnVacances(jour, retraits) ? 'en_vacances' : 'a_lieu';
}
