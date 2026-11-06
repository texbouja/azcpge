import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TexteDeMessage } from '../texte';

// La feuille KaTeX n'a pas de sens sans navigateur ; Vite la passerait à PostCSS.
vi.mock('katex/dist/katex.min.css', () => ({}));

const rendu = (texte: string) => renderToStaticMarkup(<TexteDeMessage texte={texte} />);

describe('le texte d’un message, rendu', () => {
  it('ne montre pas un commentaire HTML, sur plusieurs paragraphes (6 nov.)', () => {
    const html = rendu('<!-- **Matrices**\n\n(Oral) -->\n\n**Exercice**\n\n<!--**Question 4** ouvert.-->');
    expect(html).not.toContain('&lt;!--');
    expect(html).not.toContain('Matrices');
    expect(html).not.toContain('Question 4');
    expect(html).toContain('<strong>Exercice</strong>');
  });

  it('laisse le HTML écrit en texte', () => {
    const html = rendu('<script>alert(1)</script> <img src=x onerror=alert(1)>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;');
  });

  it('rend les formules par KaTeX, en ligne et en bloc', () => {
    const html = rendu('Soit $\\frac{a}{b}$.\n\n$$\\int_0^1 f$$');
    expect(html).toContain('class="katex"');
    expect(html).toContain('katex-display');
    expect(html).toContain('overflow-x-auto');
  });

  it('ne lève pas sur une formule fausse', () => {
    expect(() => rendu('$\\frac{a$')).not.toThrow();
    expect(rendu('$\\frac{a$')).toContain('katex');
  });

  it('ne fait un lien que vers https ou mailto', () => {
    expect(rendu('[ici](https://mpstar.ma)')).toContain('href="https://mpstar.ma"');
    expect(rendu('[ici](https://mpstar.ma)')).toContain('rel="noopener noreferrer"');
    expect(rendu('[ici](javascript:alert(1))')).not.toContain('href=');
  });

  it('rend un titre en paragraphe gras, et le Markdown courant', () => {
    const html = rendu('# Question\n\n- **un**\n- *deux*\n\n`code`');
    expect(html).not.toMatch(/<h[1-6]/);
    expect(html).toContain('<p dir="ltr" class="font-semibold">Question</p>');
    expect(html).toContain('<ul');
    expect(html).toContain('<strong>un</strong>');
    expect(html).toContain('<em>deux</em>');
    expect(html).toContain('<code');
  });

  it('garde les retours à la ligne d’un paragraphe', () => {
    expect(rendu('ligne 1\nligne 2')).toContain('whitespace-pre-line');
  });

  it('lit une image par son texte', () => {
    const html = rendu('![la figure](https://x/y.png)');
    expect(html).not.toContain('<img');
    expect(html).toContain('la figure');
  });
});
