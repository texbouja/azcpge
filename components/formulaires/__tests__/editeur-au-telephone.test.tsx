/**
 * **L'éditeur au téléphone** (0.68.1, Sadik, 18 nov. 2026) : l'énoncé sur
 * quatre lignes, un choix sur deux, son aperçu sur sa ligne propre.
 */
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { EditeurDeFormulaire, type EtatEdite, type Reglages } from '../editeur-de-formulaire';

vi.mock('@/hooks/use-preambule', () => ({ usePreambule: () => ({}) }));
vi.mock('@/hooks/use-media-query', () => ({ useIsMobile: () => true }));

const reglages: Reglages = { titre: 'EVN', description: '', prerequis: '', anonyme: false, modifiable: false, correction: 'a_la_fermeture', ouvreLe: '', fermeLe: '' };
let dernier: EtatEdite;
function Banc() {
  const [e, setE] = useState<EtatEdite>({ questions: [{ type: 'radiogroup', name: 'q1', title: 'Module', choices: ['$|z|$', 'rien'], correctAnswer: 'rien' }], reglages, reserve: {} });
  dernier = e;
  return <EditeurDeFormulaire quiz questions={e.questions} reglages={e.reglages} reserve={e.reserve} onChanger={(p) => setE((x) => ({ ...x, ...p }))} focaliser={null} onFocaliser={() => {}} />;
}

describe('L’éditeur au téléphone', () => {
  it('donne quatre lignes à l’énoncé, deux à un choix, et l’aperçu sous le champ', () => {
    render(<Banc />);
    expect((screen.getByDisplayValue('Module') as HTMLTextAreaElement).rows).toBe(4);
    const choix = screen.getByDisplayValue('$|z|$');
    expect(choix.tagName).toBe('TEXTAREA');
    expect((choix as HTMLTextAreaElement).rows).toBe(2);
    // L'aperçu n'est pas dans la rangée du champ, mais juste après elle.
    const rangee = choix.parentElement!;
    expect(rangee.querySelector('.katex')).toBeNull();
    expect(rangee.nextElementSibling?.querySelector('.katex')).not.toBeNull();
  });

  it('un retour saisi dans un choix n’en est pas un', () => {
    render(<Banc />);
    fireEvent.change(screen.getByDisplayValue('rien'), { target: { value: 'rien\nde plus' } });
    expect(dernier.questions[0].choices).toEqual(['$|z|$', 'rien de plus']);
    // La bonne réponse suit son choix.
    expect(dernier.questions[0].correctAnswer).toBe('rien de plus');
  });
});
