/**
 * **Le quiz, du fichier à l'éditeur et retour** (chantier 0.68.4) — un quiz
 * publié vit dans un fichier `.quiz.json` du Contenu, au format
 * `azcpge.formulaire`. L'éditeur, lui, tient des questions SurveyJS et des
 * réglages en champs de saisie. Pur : l'écran et ses tests l'emploient.
 */
import type { Reglages } from '@/components/formulaires/editeur-de-formulaire';
import type { Question } from '@/lib/formulaires/questions';
import { ecrireUnFormulaire, lireLeFichier, lireUnFormulaire, type FormulaireImporte } from '@/lib/formulaires/import';

export interface QuizEdite {
  questions: Question[];
  reglages: Reglages;
}

export const REGLAGES_D_UN_QUIZ: Reglages = { titre: '', description: '', prerequis: '', anonyme: false, modifiable: false, correction: 'a_la_fermeture', ouvreLe: '', fermeLe: '' };
export const QUIZ_VIDE: QuizEdite = { questions: [], reglages: REGLAGES_D_UN_QUIZ };

/** Un quiz lu (par la règle de l'import), en état de l'éditeur. */
export function quizEdite(corps: FormulaireImporte['corps']): QuizEdite {
  return {
    questions: corps.definition.elements ?? [],
    reglages: {
      titre: corps.titre,
      description: corps.description ?? '',
      prerequis: corps.prerequis ?? '',
      anonyme: false,
      modifiable: corps.modifiable,
      correction: corps.correction,
      ouvreLe: corps.ouvreLe ?? '',
      fermeLe: corps.fermeLe ?? '',
    },
  };
}

/** L'état de l'éditeur, en texte du fichier. */
export function texteDuQuiz(q: QuizEdite): string {
  const { objet } = ecrireUnFormulaire({
    ...q.reglages,
    nature: 'quiz',
    anonyme: false,
    description: q.reglages.description.trim() || null,
    prerequis: q.reglages.prerequis.trim() || null,
    ouvreLe: q.reglages.ouvreLe || null,
    fermeLe: q.reglages.fermeLe || null,
    definition: { elements: q.questions },
  });
  return `${JSON.stringify(objet, null, 2)}\n`;
}

/** Les erreurs que la publication opposerait au quiz, par la règle de l'import ; vide s'il est prêt. */
export function erreursDuQuiz(q: QuizEdite): string[] {
  const l = lireUnFormulaire(JSON.parse(texteDuQuiz(q)));
  return l.ok ? [] : l.erreurs;
}

/** Un quiz trouvé dans un fichier chargé : son titre, et sa lecture. */
export type QuizTrouve = { source: string; titre: string; lecture: { ok: true; quiz: QuizEdite } | { ok: false; erreurs: string[] } };

/**
 * **Les quiz d'un texte chargé** : un fichier en porte un ou plusieurs ; la
 * fenêtre en prend un. Un sondage s'écarte, avec son message.
 */
export function quizDuTexte(source: string, texte: string): QuizTrouve[] {
  const contenu = lireLeFichier(texte);
  if (!contenu.ok) return [{ source, titre: source, lecture: { ok: false, erreurs: [contenu.erreur] } }];
  return contenu.formulaires.map((f, i) => {
    const titreBrut = f.brut && typeof f.brut === 'object' && typeof (f.brut as { titre?: unknown }).titre === 'string' ? (f.brut as { titre: string }).titre : source;
    const nom = contenu.formulaires.length > 1 ? `${source} · ${i + 1}` : source;
    const l = lireUnFormulaire(f.brut, f.enveloppe);
    if (!l.ok) return { source: nom, titre: titreBrut, lecture: { ok: false as const, erreurs: l.erreurs } };
    if (l.formulaire.nature !== 'quiz') return { source: nom, titre: titreBrut, lecture: { ok: false as const, erreurs: ['nature : ici, un « quiz »'] } };
    return { source: nom, titre: l.formulaire.corps.titre, lecture: { ok: true as const, quiz: quizEdite(l.formulaire.corps) } };
  });
}
