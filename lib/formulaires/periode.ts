/**
 * **Un formulaire de restauration pour une période** (Sadik, 19 nov. 2026 :
 * « Dupliquer n'est pas très adapté parce qu'il demande ensuite de réécrire
 * toutes les dates »). Le formulaire d'une période se tire d'un modèle — un
 * formulaire de restauration existant : ses repas, ses réglages, son public —
 * et des jours choisis. Les jours, les titres et les heures se calculent.
 *
 * Des jours du calendrier (`AAAA-MM-JJ`) et des heures murales
 * (`AAAA-MM-JJTHH:MM`) : l'arithmétique se fait sur le calendrier, sans
 * fuseau. Pur.
 */
import type { Definition, Question } from '@/lib/formulaires/questions';
import { questionsDe } from '@/lib/formulaires/questions';

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'] as const;
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'] as const;
const JOUR = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS = 86_400_000;

/** Les repas par défaut, quand le modèle n'en dit rien. */
export const REPAS = ['Petit-déjeuner', 'Déjeuner', 'Dîner'];

const enJours = (jour: string) => {
  const m = JOUR.exec(jour);
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / MS : NaN;
};
const deJours = (n: number) => new Date(n * MS).toISOString().slice(0, 10);

/** Un jour décalé de `n` jours. */
export function decalerLeJour(jour: string, n: number): string {
  return deJours(enJours(jour) + n);
}

/** L'écart, en jours, de `a` à `b`. */
export function ecartEnJours(a: string, b: string): number {
  return enJours(b) - enJours(a);
}

/** Le jour de la semaine : 0 dimanche … 6 samedi. */
export function jourDeLaSemaine(jour: string): number {
  return ((enJours(jour) % 7) + 11) % 7; // le 1ᵉʳ janvier 1970 était un jeudi
}

/** Une heure murale décalée de `n` jours ; rien si elle n'en est pas une. */
export function decalerLHeure(mural: string | null | undefined, n: number): string | null {
  const m = mural ? /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(mural) : null;
  return m ? `${decalerLeJour(m[1], n)}T${m[2]}` : null;
}

/** Les jours de `du` à `au`, bornes comprises, aux jours de la semaine retenus. */
export function joursDeLaPeriode(du: string, au: string, jours: readonly number[]): string[] {
  const a = enJours(du);
  const b = enJours(au);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a || b - a > 62) return [];
  const retenus = new Set(jours);
  const liste: string[] = [];
  for (let n = a; n <= b; n++) if (retenus.has(jourDeLaSemaine(deJours(n)))) liste.push(deJours(n));
  return liste;
}

/** « Lundi 23 novembre ». */
export function jourEnMots(jour: string): string {
  const [, mois, j] = jour.split('-').map(Number);
  const nom = JOURS[jourDeLaSemaine(jour)];
  return `${nom[0].toUpperCase()}${nom.slice(1)} ${j} ${MOIS[mois - 1]}`;
}

/** « Réservations du 23 au 28 novembre » ; « du 30 novembre au 5 décembre » ; l'année quand elle change. */
export function titreDeLaPeriode(premier: string, dernier: string): string {
  const [a1, m1, j1] = premier.split('-').map(Number);
  const [a2, m2, j2] = dernier.split('-').map(Number);
  if (premier === dernier) return `Réservations du ${jourEnMots(premier).toLowerCase()}`;
  if (a1 !== a2) return `Réservations du ${j1} ${MOIS[m1 - 1]} ${a1} au ${j2} ${MOIS[m2 - 1]} ${a2}`;
  if (m1 !== m2) return `Réservations du ${j1} ${MOIS[m1 - 1]} au ${j2} ${MOIS[m2 - 1]}`;
  return `Réservations du ${j1} au ${j2} ${MOIS[m2 - 1]}`;
}

/** Les questions de jour du modèle : celles à choix multiple. */
const questionsDeJour = (d: Definition): Question[] => questionsDe(d).filter((q) => q.type === 'checkbox');

/**
 * **La définition d'une période** : une question par jour, à la manière de
 * la première question de jour du modèle (ses repas, ses réglages) ; un nom
 * par jour, unique (`lundi_23_11`).
 */
export function definitionDeLaPeriode(jours: readonly string[], modele: Definition): Definition {
  const gabarit = questionsDeJour(modele)[0];
  const { name: _n, title: _t, ...reste } = gabarit ?? { type: 'checkbox', name: '', choices: REPAS };
  return {
    elements: jours.map((jour) => {
      const [, mois, j] = jour.split('-');
      return { ...structuredClone(reste), type: 'checkbox', name: `${JOURS[jourDeLaSemaine(jour)]}_${j}_${mois}`, title: jourEnMots(jour) } as Question;
    }),
  };
}

/**
 * **Le premier jour d'un modèle**, relu dans l'énoncé de sa première
 * question de jour (« Lundi 23 novembre ») ; l'année, la plus proche du jour
 * de référence (son ouverture, sa fermeture). Rien si l'énoncé ne le dit pas.
 */
export function premierJourDuModele(modele: Definition, reference: string | null | undefined): string | null {
  const q = questionsDeJour(modele)[0];
  const m = q?.title ? /(\d{1,2})\s+(janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre)/i.exec(q.title) : null;
  const ref = reference?.slice(0, 10);
  if (!m || !ref || !JOUR.test(ref)) return null;
  const nom = m[2].toLowerCase().replace('fevrier', 'février').replace('aout', 'août').replace('decembre', 'décembre');
  const mois = MOIS.indexOf(nom as (typeof MOIS)[number]) + 1;
  const an = Number(ref.slice(0, 4));
  const candidats = [an - 1, an, an + 1].map((a) => `${a}-${String(mois).padStart(2, '0')}-${m[1].padStart(2, '0')}`);
  return candidats.reduce((meilleur, c) => (Math.abs(ecartEnJours(ref, c)) < Math.abs(ecartEnJours(ref, meilleur)) ? c : meilleur));
}

/** Les jours de la semaine présents dans un modèle (relus dans ses énoncés) ; du lundi au samedi par défaut. */
export function joursDuModele(modele: Definition): number[] {
  const vus = new Set<number>();
  for (const q of questionsDeJour(modele)) {
    const i = JOURS.findIndex((j) => (q.title ?? '').toLowerCase().startsWith(j));
    if (i >= 0) vus.add(i);
  }
  return vus.size ? [...vus].sort() : [1, 2, 3, 4, 5, 6];
}

export interface Proposition {
  du: string;
  au: string;
  jours: number[];
  ouvreLe: string | null;
  fermeLe: string | null;
}

/**
 * **Ce que l'on propose** pour la période suivante d'un modèle : la même
 * étendue, une semaine plus tard ; l'ouverture et la fermeture décalées
 * d'autant. Rien si le modèle ne dit pas ses jours.
 */
export function periodeSuivante(modele: Definition, reglages: { ouvreLe: string | null; fermeLe: string | null }): Proposition | null {
  const premier = premierJourDuModele(modele, reglages.fermeLe ?? reglages.ouvreLe);
  if (!premier) return null;
  const nb = questionsDeJour(modele).length;
  const jours = joursDuModele(modele);
  // Le dernier jour : le premier, plus l'étendue que couvrent les jours retenus.
  let dernier = premier;
  let compte = 1;
  while (compte < nb && ecartEnJours(premier, dernier) < 62) {
    dernier = decalerLeJour(dernier, 1);
    if (jours.includes(jourDeLaSemaine(dernier))) compte++;
  }
  return {
    du: decalerLeJour(premier, 7),
    au: decalerLeJour(dernier, 7),
    jours,
    ouvreLe: decalerLHeure(reglages.ouvreLe, 7),
    fermeLe: decalerLHeure(reglages.fermeLe, 7),
  };
}

/** L'ouverture et la fermeture d'une période, décalées comme son premier jour l'est de celui du modèle. */
export function heuresDeLaPeriode(modele: Definition, reglages: { ouvreLe: string | null; fermeLe: string | null }, du: string): { ouvreLe: string | null; fermeLe: string | null } {
  const premier = premierJourDuModele(modele, reglages.fermeLe ?? reglages.ouvreLe);
  if (!premier) return { ouvreLe: null, fermeLe: null };
  const n = ecartEnJours(premier, du);
  return { ouvreLe: decalerLHeure(reglages.ouvreLe, n), fermeLe: decalerLHeure(reglages.fermeLe, n) };
}
