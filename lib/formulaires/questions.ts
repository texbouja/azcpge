/**
 * **Les questions d'un formulaire, sans SurveyJS** (chantier 0.68) — les
 * types et les lectures pures, que l'éditeur et l'écran importent sans
 * charger la bibliothèque (459 Ko : elle ne vient qu'à l'ouverture d'un
 * formulaire).
 */
/**
 * **Les types de question admis** : choix unique, choix multiple, vrai/faux,
 * réponse courte (texte ou nombre), réponse longue, échelle, classement.
 * Pas de `html` (du balisage brut), pas de fichier, pas de matrice pour
 * l'instant.
 */
export const TYPES_ADMIS = ['radiogroup', 'checkbox', 'boolean', 'text', 'comment', 'rating', 'ranking'] as const;
export type TypeDeQuestion = (typeof TYPES_ADMIS)[number];

/** **Les propriétés refusées** : ce qui irait chercher ailleurs, ou exécuterait. */
export const REFUSEES = ['choicesByUrl', 'completedHtml', 'completedHtmlOnCondition', 'loadingHtml', 'navigateToUrl', 'navigateToUrlOnCondition', 'surveyId', 'surveyPostId', 'clientId'];

export interface Definition {
  title?: string;
  description?: string;
  pages?: Array<{ name?: string; elements?: Question[] }>;
  elements?: Question[];
  [cle: string]: unknown;
}
export interface Question {
  type: string;
  name: string;
  title?: string;
  correctAnswer?: unknown;
  tolerance?: number;
  elements?: Question[];
  [cle: string]: unknown;
}

/** Les questions, toutes pages et panneaux compris. */
export function questionsDe(d: Definition): Question[] {
  const plat = (l: Question[] = []): Question[] => l.flatMap((q) => (q.type === 'panel' ? plat(q.elements) : [q]));
  return [...plat(d.elements), ...(d.pages ?? []).flatMap((p) => plat(p.elements))];
}

/**
 * **Le séparateur de SurveyJS, hors d'atteinte** : il lit `valeur|texte` dans
 * un choix, et coupait donc un module ou une norme (`$|z|$`, `\|x\|`). Un
 * caractère de contrôle, que personne n'écrit, le remplace — au serveur comme
 * au navigateur (`ItemValue.Separator`).
 */
export const SEPARATEUR_DE_SURVEYJS = '\u001f';

/**
 * **Les points d'une question** (0.68.2) : ce que l'auteur a posé, un nombre
 * positif (demi-points compris) ; 1 sinon. Pur.
 */
export function pointsDe(q: Question): number {
  const p = Number(q.points);
  return Number.isFinite(p) && p > 0 ? p : 1;
}
