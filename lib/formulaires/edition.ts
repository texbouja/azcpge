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
