import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import type { Question } from '@/lib/formulaires/questions';

// SurveyJS est remplacé par une surface qui rend une copie toute faite : on
// éprouve le parcours (accueil, copie, correction), pas la bibliothèque.
vi.mock('next/dynamic', () => ({
  default: () =>
    function Surface({ onEnvoyer, definition }: { onEnvoyer: (d: Record<string, unknown>) => Promise<boolean>; definition: { elements: Question[] } }) {
      return (
        <div>
          <span data-testid="sans-correction">{String(!JSON.stringify(definition).includes('correctAnswer'))}</span>
          <button type="button" onClick={() => void onEnvoyer({ q1: '$|z|$', q2: true })}>
            envoyer-la-copie
          </button>
        </div>
      );
    },
}));
vi.mock('@/hooks/use-preambule', () => ({ usePreambule: () => ({}) }));

import { Essai } from '../essai';

const questions: Question[] = [
  { type: 'radiogroup', name: 'q1', title: 'Module', choices: ['$|z|$', '$z^2$'], correctAnswer: '$|z|$' },
  { type: 'boolean', name: 'q2', title: 'Faux', correctAnswer: false },
];
const reglages = { titre: 'EVN', description: 'Les normes', prerequis: 'Le cours', anonyme: false, modifiable: false, correction: 'a_la_fermeture' as const, ouvreLe: '', fermeLe: '' };

describe('Essai d’un quiz', () => {
  it('passe par l’accueil, cache les réponses, corrige aussitôt, recommence', async () => {
    render(<Essai nature="quiz" questions={questions} reglages={reglages} />);
    expect(screen.getByText('Les normes')).toBeInTheDocument();
    expect(screen.getByText('Le cours')).toBeInTheDocument();
    expect(screen.queryByText('envoyer-la-copie')).toBeNull();

    fireEvent.click(screen.getByText('commencer'));
    expect(screen.getByTestId('sans-correction').textContent).toBe('true');
    fireEvent.click(screen.getByText('envoyer-la-copie'));

    await waitFor(() => expect(screen.getByText('bonne_reponse')).toBeInTheDocument());
    expect(screen.getAllByText('ta_reponse')).toHaveLength(2);

    fireEvent.click(screen.getByText('recommencer'));
    expect(screen.getByText('commencer')).toBeInTheDocument();
  });
});
