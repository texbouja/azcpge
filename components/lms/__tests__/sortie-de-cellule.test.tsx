import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { enMacros, PREAMBULE_PAR_DEFAUT } from '@/lib/lms/preambule';

vi.mock('@/hooks/use-preambule', () => ({ usePreambule: () => enMacros(PREAMBULE_PAR_DEFAUT) }));
const { SortieDeCellule, sansDelimiteurs } = await import('../sortie-de-cellule');

/** **Les sorties d'une cellule** (0.70.1) : des données, mises en forme par le socle. */
describe('SortieDeCellule', () => {
  it('le LaTeX de sympy, sans ses délimiteurs, avec le préambule', () => {
    expect(sansDelimiteurs('$\\displaystyle \\frac{\\sqrt{\\pi}}{2}$')).toBe('\\displaystyle \\frac{\\sqrt{\\pi}}{2}');
    expect(sansDelimiteurs('$$x$$')).toBe('x');
    const { container } = render(<SortieDeCellule sortie={{ genre: 'latex', texte: '$x \\in \\R$' }} />);
    expect(container.querySelector('.katex-display')).not.toBeNull();
    expect(container.innerHTML).toContain('mathbb');
  });

  it('le Markdown par le rendu du socle', () => {
    const { container } = render(<SortieDeCellule sortie={{ genre: 'markdown', texte: '**gras** et $x^2$' }} />);
    expect(container.querySelector('strong')?.textContent).toBe('gras');
    expect(container.querySelector('.katex')).not.toBeNull();
  });

  it('une figure SVG en image : ses scripts ne s’exécutent pas dans la page', () => {
    const { container } = render(<SortieDeCellule sortie={{ genre: 'svg', texte: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>' }} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')?.getAttribute('src')).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
  });

  it('le texte et l’erreur, en texte', () => {
    const { container } = render(<SortieDeCellule sortie={{ genre: 'erreur', texte: '<b>ZeroDivisionError</b>' }} />);
    expect(container.querySelector('b')).toBeNull();
    expect(container.querySelector('pre')?.textContent).toBe('<b>ZeroDivisionError</b>');
  });
});
