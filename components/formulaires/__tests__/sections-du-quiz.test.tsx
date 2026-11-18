/**
 * **Description et Prérequis, par la chaîne des documents** (0.68.1) — une
 * liste markdown reste une liste, une formule passe par KaTeX.
 */
import { render } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

vi.mock('@/hooks/use-preambule', () => ({ usePreambule: () => ({}) }));
vi.mock('@/components/lms/editeur/editeur.css', () => ({}));

import { SectionsDuQuiz } from '../remplir';

describe('SectionsDuQuiz', () => {
  it('rend le markdown et les formules, et tait une section vide', () => {
    const { container } = render(<SectionsDuQuiz description={'Quiz sur **les normes**.'} prerequis={'- Le cours\n- Le rayon spectral $\\rho(A)$'} />);
    expect(container.querySelectorAll('.md-rendu')).toHaveLength(2);
    expect(container.querySelector('strong')?.textContent).toBe('les normes');
    expect(container.querySelectorAll('li')).toHaveLength(2);
    expect(container.querySelector('.katex')).not.toBeNull();
    const vide = render(<SectionsDuQuiz description={'  '} prerequis={null} />);
    expect(vide.container.innerHTML).toBe('');
  });

  it('en compact, deux lignes au plus, sans titre de bloc', () => {
    const { container } = render(<SectionsDuQuiz description={'# Titre\n\nTexte'} prerequis={null} compact />);
    expect(container.querySelector('.md-compact.line-clamp-2')).not.toBeNull();
    expect(container.querySelector('h3')).toBeNull();
  });
});
