/**
 * **L'édition d'un formulaire, en fonctions pures** (chantier 0.68.1).
 *
 * L'éditeur n'est qu'une vue : tout geste sur les questions (changer de
 * type, et, en couche 2, insérer, dupliquer, déplacer, retirer) passe par
 * une fonction d'ici, testée seule. Aucune ne charge SurveyJS.
 *
 * **La réserve.** Un changement de type ne peut pas tout porter : une
 * bonne réponse *Vrai*, une tolérance, une échelle n'ont pas de sens pour
 * un choix unique. Ce que le nouveau type ne porte pas se range dans la
 * réserve de l'éditeur (par question, par type) et revient avec son type.
 * La réserve vit le temps de l'édition (et dans le brouillon de
 * l'appareil). Elle ne s'enregistre jamais : la définition porte ce que
 * l'auteur a écrit pour le type choisi, rien d'autre.
 */
import type { Question, TypeDeQuestion } from '@/lib/formulaires/questions';

/** Les types dont les réponses sont des choix écrits par l'auteur. */
export const TYPES_A_CHOIX: readonly TypeDeQuestion[] = ['radiogroup', 'checkbox', 'ranking'];

/** Ce qui est propre à un type : le reste (nom, énoncé, obligatoire…) passe d'un type à l'autre. */
const PROPRES = ['choices', 'correctAnswer', 'tolerance', 'inputType', 'rateMin', 'rateMax', 'labelTrue', 'labelFalse'] as const;

/** Question → type → ce que ce type portait. */
export type Reserve = Record<string, Partial<Record<string, Partial<Question>>>>;

const aChoix = (type: string) => (TYPES_A_CHOIX as readonly string[]).includes(type);

function propres(q: Question): Partial<Question> {
  const p: Partial<Question> = {};
  for (const cle of PROPRES) if (q[cle] !== undefined) (p as Record<string, unknown>)[cle] = q[cle];
  return p;
}

function sansPropres(q: Question): Question {
  const c: Question = { ...q };
  for (const cle of PROPRES) delete c[cle];
  return c;
}

/** Ce qu'un type porte à sa naissance. */
export function proprietesNeuves(type: TypeDeQuestion): Partial<Question> {
  if (aChoix(type)) return { choices: ['', ''] };
  if (type === 'rating') return { rateMin: 1, rateMax: 5 };
  return {};
}

/** Une bonne réponse, ramenée aux choix existants ; rien si elle n'y est plus. */
function bonneParmi(type: string, bonne: unknown, choix: string[]): unknown {
  if (type === 'ranking') return undefined;
  const valeurs = (Array.isArray(bonne) ? bonne : bonne === undefined || bonne === null || bonne === '' ? [] : [bonne]).map(String).filter((v) => choix.includes(v));
  if (type === 'checkbox') return valeurs.length ? choix.filter((c) => valeurs.includes(c)) : undefined;
  return valeurs.length === 1 ? valeurs[0] : undefined;
}

/**
 * **Changer de type sans rien perdre.** Les choix passent d'un type à
 * choix à l'autre, tels qu'ils sont à cet instant ; la bonne réponse se
 * convertit quand le sens le permet (une valeur ↔ une liste d'un élément).
 * Ce que le nouveau type ne porte pas va dans la réserve ; ce que la
 * réserve gardait pour le nouveau type revient.
 */
export function changerDeType(q: Question, type: TypeDeQuestion, reserve: Reserve): { question: Question; reserve: Reserve } {
  if (q.type === type) return { question: q, reserve };
  const ancien = q.type;
  const deLaQuestion = { ...(reserve[q.name] ?? {}), [ancien]: propres(q) };
  const garde = deLaQuestion[type];
  const suite: Question = { ...sansPropres(q), type, ...(garde ?? proprietesNeuves(type)) };

  if (aChoix(type)) {
    // Les choix les plus récents l'emportent : ceux de la question, sinon ceux d'un type à choix gardé.
    const source: Partial<Question> | undefined = aChoix(ancien) ? q : Object.entries(deLaQuestion).find(([t, p]) => aChoix(t) && Array.isArray(p?.choices))?.[1];
    const choix = [...((source?.choices as string[] | undefined) ?? (suite.choices as string[] | undefined) ?? ['', ''])];
    suite.choices = choix;
    // La bonne réponse : celle que ce type avait, si ses choix existent encore ; sinon, convertie de la source des choix.
    const bonne = bonneParmi(type, garde?.correctAnswer, choix) ?? bonneParmi(type, source?.correctAnswer, choix);
    if (bonne === undefined) delete suite.correctAnswer;
    else suite.correctAnswer = bonne;
  }

  return { question: suite, reserve: { ...reserve, [q.name]: deLaQuestion } };
}

/** Un nom de question neuf, unique dans le formulaire (le serveur refuse un nom en double). */
export function nomNeuf(questions: readonly Question[], tirer: () => string = () => Math.random().toString(36).slice(2, 8)): string {
  const pris = new Set(questions.map((q) => q.name));
  for (;;) {
    const nom = `q${tirer()}`;
    if (!pris.has(nom)) return nom;
  }
}

/** Une question neuve du type donné. */
export function questionNeuve(type: TypeDeQuestion, questions: readonly Question[], tirer?: () => string): Question {
  return { type, name: nomNeuf(questions, tirer), title: '', ...proprietesNeuves(type) };
}

/** **Insérer** une question à la position donnée (0 : en tête ; la longueur : à la fin). */
export function inserer(questions: readonly Question[], position: number, q: Question): Question[] {
  const i = Math.max(0, Math.min(position, questions.length));
  return [...questions.slice(0, i), q, ...questions.slice(i)];
}

/** **Dupliquer** une question : la copie suit l'originale, sous un nom neuf. */
export function dupliquerLaQuestion(questions: readonly Question[], i: number, tirer?: () => string): { questions: Question[]; copie: Question } {
  const copie: Question = { ...structuredClone(questions[i]), name: nomNeuf(questions, tirer) };
  return { questions: inserer(questions, i + 1, copie), copie };
}

/** **Déplacer** une question d'un cran (−1 : vers le haut) ; sans effet aux bords. */
export function deplacer(questions: readonly Question[], i: number, sens: -1 | 1): Question[] {
  const j = i + sens;
  if (i < 0 || i >= questions.length || j < 0 || j >= questions.length) return [...questions];
  const l = [...questions];
  [l[i], l[j]] = [l[j], l[i]];
  return l;
}

/** **Retirer** une question. */
export function retirer(questions: readonly Question[], i: number): Question[] {
  return questions.filter((_, j) => j !== i);
}

/**
 * **L'historique de l'éditeur** — *Annuler* et *Rétablir*. Chaque geste y
 * pose un état ; la frappe continue dans un même champ (même `cle`, à moins
 * d'une seconde d'intervalle) s'y regroupe en un seul pas.
 */
export interface Historique<T> {
  passe: T[];
  present: T;
  futur: T[];
  /** Le champ du dernier geste regroupable, et son instant. */
  cle: string | null;
  instant: number;
}

export const PROFONDEUR_DE_L_HISTORIQUE = 200;
const REGROUPEMENT_MS = 1000;

export function historiqueNeuf<T>(present: T): Historique<T> {
  return { passe: [], present, futur: [], cle: null, instant: 0 };
}

export function poser<T>(h: Historique<T>, present: T, cle: string | null, maintenant: number): Historique<T> {
  if (Object.is(present, h.present)) return h;
  const regroupe = cle !== null && cle === h.cle && maintenant - h.instant < REGROUPEMENT_MS;
  const passe = regroupe ? h.passe : [...h.passe, h.present].slice(-PROFONDEUR_DE_L_HISTORIQUE);
  return { passe, present, futur: [], cle, instant: maintenant };
}

export function annuler<T>(h: Historique<T>): Historique<T> {
  if (!h.passe.length) return h;
  return { passe: h.passe.slice(0, -1), present: h.passe[h.passe.length - 1], futur: [h.present, ...h.futur], cle: null, instant: 0 };
}

export function retablir<T>(h: Historique<T>): Historique<T> {
  if (!h.futur.length) return h;
  return { passe: [...h.passe, h.present], present: h.futur[0], futur: h.futur.slice(1), cle: null, instant: 0 };
}
