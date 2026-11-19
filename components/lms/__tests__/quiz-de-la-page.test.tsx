import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

/** **Le quiz dans la page de sa publication** (0.68.4) : l'élève le remplit ; qui le gère l'essaie et lit ses résultats. */
vi.mock('@/lib/auth/active-account-slot', () => ({ getActiveAccountSlotHeaders: () => ({}) }));
vi.mock('@/components/formulaires/remplir', () => ({ Remplir: ({ id }: { id: string }) => <p>remplir {id}</p>, SectionsDuQuiz: ({ description }: { description: string | null }) => <p>{description}</p> }));
vi.mock('@/components/formulaires/essai', () => ({ Essai: ({ questions }: { questions: unknown[] }) => <p>essai {questions.length}</p> }));
vi.mock('@/components/formulaires/gestion', () => ({ Resultats: ({ id }: { id: string }) => <p>resultats {id}</p> }));
const reponse = vi.hoisted(() => ({ corps: null as unknown, ok: true }));
vi.mock('@/lib/browser-navigation', () => ({ apiFetch: vi.fn(async () => ({ ok: reponse.ok, json: async () => reponse.corps })) }));

import { QuizDeLaPage } from '../quiz-de-la-page';

describe('le quiz dans la page de sa publication', () => {
  it('l’élève le remplit', async () => {
    reponse.corps = { formulaire: { id: 'f1' } };
    render(<QuizDeLaPage formulaireId="f1" />);
    expect(await screen.findByText('remplir f1')).toBeInTheDocument();
  });

  it('qui le gère lit ses résultats, puis l’essaie', async () => {
    reponse.corps = { gerer: true, formulaire: { titre: 'Normes', description: 'Les normes.', prerequis: null, definition: { elements: [{ type: 'boolean', name: 'q1' }] }, modifiable: false, correction: 'aussitot', ouvreLe: null, fermeLe: null } };
    render(<QuizDeLaPage formulaireId="f1" />);
    expect(await screen.findByText('resultats f1')).toBeInTheDocument();
    expect(screen.getByText('Les normes.')).toBeInTheDocument();
    fireEvent.click(screen.getByText('quiz_essayer'));
    expect(screen.getByText('essai 1')).toBeInTheDocument();
  });
});
