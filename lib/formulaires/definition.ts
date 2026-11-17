/**
 * **La définition d'un formulaire** (chantier 0.68) — le JSON de SurveyJS,
 * réduit à ce que la plateforme sert, vérifié avant d'être gardé, privé de ses
 * bonnes réponses avant d'aller à l'élève, et corrigé au serveur.
 *
 * Les formules et le texte riche passent par le rendu de la plateforme
 * (markdown-it + KaTeX) : SurveyJS le demande à `onTextMarkdown`.
 */
import { ItemValue, Model, Serializer } from 'survey-core';
import { REFUSEES, SEPARATEUR_DE_SURVEYJS, TYPES_ADMIS, questionsDe, type Definition } from '@/lib/formulaires/questions';

export { TYPES_ADMIS, questionsDe, type Definition, type Question, type TypeDeQuestion } from '@/lib/formulaires/questions';

// La tolérance d'une réponse numérique : |réponse − attendue| ≤ tolérance.
if (!Serializer.findProperty('text', 'tolerance')) Serializer.addProperty('text', { name: 'tolerance:number', default: 0 });
// Un choix se garde entier, barres comprises.
ItemValue.Separator = SEPARATEUR_DE_SURVEYJS;

export type Verdict = { ok: true } | { ok: false; erreur: 'type_refuse' | 'propriete_refusee' | 'nom_double' | 'vide'; detail: string };

/** **Vérifier avant de garder** : des types admis, des noms uniques, rien qui sorte. */
export function verifierLaDefinition(d: Definition): Verdict {
  const questions = questionsDe(d);
  if (!questions.length) return { ok: false, erreur: 'vide', detail: '' };
  const vus = new Set<string>();
  for (const q of questions) {
    if (!(TYPES_ADMIS as readonly string[]).includes(q.type)) return { ok: false, erreur: 'type_refuse', detail: q.type };
    if (!q.name || vus.has(q.name)) return { ok: false, erreur: 'nom_double', detail: q.name ?? '' };
    vus.add(q.name);
  }
  const texte = JSON.stringify(d);
  for (const p of REFUSEES) if (texte.includes(`"${p}"`)) return { ok: false, erreur: 'propriete_refusee', detail: p };
  return { ok: true };
}

/** **Ce que reçoit l'élève** : la définition sans ses bonnes réponses ni ses tolérances. */
export function sansCorrection(d: Definition): Definition {
  return JSON.parse(JSON.stringify(d), (cle, valeur) => (cle === 'correctAnswer' || cle === 'tolerance' ? undefined : valeur));
}

export interface Correction {
  /** Les questions notées (celles qui ont une bonne réponse). */
  total: number;
  bonnes: number;
  /** Sur 20, arrondie au centième ; `null` sans question notée. */
  note: number | null;
  /** Question par question : juste ou non. */
  parQuestion: Record<string, boolean>;
}

const tolere = (reponse: unknown, attendue: unknown, tolerance: number) => {
  const r = Number(String(reponse ?? '').replace(',', '.'));
  const a = Number(attendue);
  return Number.isFinite(r) && Number.isFinite(a) && Math.abs(r - a) <= tolerance + 1e-9;
};

/** **Corriger au serveur** : la définition complète, les réponses reçues. */
export function corriger(d: Definition, reponses: Record<string, unknown>): Correction {
  const modele = new Model(d);
  modele.onIsAnswerCorrect.add((_, o) => {
    const q = o.question as unknown as { getType(): string; value: unknown; correctAnswer: unknown; tolerance?: number };
    if (q.getType() === 'text' && q.tolerance) o.result = tolere(q.value, q.correctAnswer, q.tolerance);
  });
  modele.data = reponses;
  const parQuestion: Record<string, boolean> = {};
  for (const q of modele.getAllQuestions()) {
    if (q.correctAnswer === undefined || q.correctAnswer === null || q.correctAnswer === '') continue;
    parQuestion[q.name] = q.isAnswerCorrect();
  }
  const total = modele.getQuizQuestionCount();
  const bonnes = modele.getCorrectAnswerCount();
  return { total, bonnes, note: total ? Math.round((bonnes * 2000) / total) / 100 : null, parQuestion };
}
