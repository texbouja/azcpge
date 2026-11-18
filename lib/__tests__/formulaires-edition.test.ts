/**
 * **L'édition d'un formulaire** (chantier 0.68.1) — changer de type sans
 * rien perdre : la recette du 18 nov. avait vidé les choix d'une question
 * passée de *Choix unique* à *Choix multiple*, sans retour possible.
 */
import { describe, expect, it } from 'vitest';
import { changerDeType, type Reserve } from '@/lib/formulaires/edition';
import type { Question, TypeDeQuestion } from '@/lib/formulaires/questions';

const unique: Question = { type: 'radiogroup', name: 'q1', title: 'Quel axiome ?', isRequired: true, choices: ['Positivité', 'Séparation', 'Homogénéité'], correctAnswer: 'Séparation' };

/** Enchaîne les types, et rend la question et la réserve finales. */
function parcours(q: Question, types: TypeDeQuestion[], reserve: Reserve = {}) {
  let etat = { question: q, reserve };
  for (const t of types) etat = changerDeType(etat.question, t, etat.reserve);
  return etat;
}

describe('changer de type', () => {
  it('passe les choix au choix multiple, la bonne réponse en liste', () => {
    const { question } = changerDeType(unique, 'checkbox', {});
    expect(question).toEqual({ ...unique, type: 'checkbox', correctAnswer: ['Séparation'] });
  });

  it('revient au type d’origine à l’identique', () => {
    for (const types of [['checkbox', 'radiogroup'], ['boolean', 'radiogroup'], ['text', 'rating', 'comment', 'radiogroup'], ['ranking', 'radiogroup']] as TypeDeQuestion[][]) {
      expect(parcours(unique, types).question).toEqual(unique);
    }
  });

  it('garde les choix modifiés sous un autre type à choix', () => {
    let etat = changerDeType(unique, 'checkbox', {});
    etat = { ...etat, question: { ...etat.question, choices: [...(etat.question.choices as string[]), 'Triangulaire'] } };
    const { question } = changerDeType(etat.question, 'radiogroup', etat.reserve);
    expect(question.choices).toEqual(['Positivité', 'Séparation', 'Homogénéité', 'Triangulaire']);
    expect(question.correctAnswer).toBe('Séparation');
  });

  it('retrouve les choix après un détour par un type sans choix', () => {
    const { question } = parcours(unique, ['boolean', 'checkbox']);
    expect(question.choices).toEqual(unique.choices);
    expect(question.correctAnswer).toEqual(['Séparation']);
  });

  it('ne garde pas une bonne réponse dont le choix a disparu', () => {
    let etat = changerDeType(unique, 'checkbox', {});
    etat = { ...etat, question: { ...etat.question, choices: ['Positivité', 'Homogénéité'], correctAnswer: undefined } };
    const { question } = changerDeType(etat.question, 'radiogroup', etat.reserve);
    expect(question.correctAnswer).toBeUndefined();
    expect('correctAnswer' in question).toBe(false);
  });

  it('choix multiple à plusieurs bonnes → choix unique : aucune bonne imposée, et elles reviennent', () => {
    const multiple: Question = { type: 'checkbox', name: 'q9', title: 'Fermés', choices: ['a', 'b', 'c'], correctAnswer: ['a', 'c'] };
    const aller = changerDeType(multiple, 'radiogroup', {});
    expect('correctAnswer' in aller.question).toBe(false);
    expect(changerDeType(aller.question, 'checkbox', aller.reserve).question).toEqual(multiple);
  });

  it('garde la tolérance d’une réponse numérique, et la bonne réponse Faux d’un vrai/faux', () => {
    const nombre: Question = { type: 'text', name: 'q15', title: '$|||A|||_1$', inputType: 'number', correctAnswer: 6, tolerance: 0.5 };
    expect(parcours(nombre, ['radiogroup', 'boolean', 'text']).question).toEqual(nombre);
    const faux: Question = { type: 'boolean', name: 'q6', title: 'Converge ?', correctAnswer: false, labelTrue: 'Vrai', labelFalse: 'Faux' };
    expect(parcours(faux, ['text', 'boolean']).question).toEqual(faux);
  });

  it('un type neuf naît avec ses propriétés, sans traîner celles d’un autre', () => {
    const { question } = changerDeType({ type: 'text', name: 'q', title: 'x', inputType: 'number', correctAnswer: 3 }, 'rating', {});
    expect(question).toEqual({ type: 'rating', name: 'q', title: 'x', rateMin: 1, rateMax: 5 });
  });

  it('les réserves de deux questions ne se mêlent pas', () => {
    const autre: Question = { type: 'radiogroup', name: 'q2', title: 'Autre', choices: ['x', 'y'], correctAnswer: 'y' };
    let r: Reserve = {};
    r = changerDeType(unique, 'boolean', r).reserve;
    const { question } = parcours(autre, ['boolean', 'radiogroup'], r);
    expect(question).toEqual(autre);
  });
});
