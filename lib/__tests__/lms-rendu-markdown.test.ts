import { describe, expect, it } from 'vitest';
import { enDiapositives, rendreMarkdown, rendreDiapositives } from '@/lib/lms/rendu-markdown';

describe('rendreMarkdown', () => {
  it('compose les formules par KaTeX, en ligne et en bloc', () => {
    const html = rendreMarkdown('Soit $f(x)=x^2$.\n\n$$\\int_0^1 f$$');
    expect(html).toContain('class="katex"');
    expect(html).toContain('katex-display');
  });

  it('une inclusion montre l’image connue, sinon son nom', () => {
    const images = new Map([['cercle.png', 'blob:x/1']]);
    expect(rendreMarkdown('![[cercle.png]]', { images })).toContain('src="blob:x/1"');
    expect(rendreMarkdown('![Le cercle](cercle.png)', { images })).toContain('src="blob:x/1"');
    expect(rendreMarkdown('![[sujet.pdf#2]]')).toContain('▣ sujet.pdf · p. 2');
  });

  it('la source d’une planche de la banque ne se montre pas ; un --- après une ligne vide trace un filet', () => {
    const html = rendreMarkdown('A\n<!-- banque: S#Planche 1 -->\nB\n\n---\n\nC');
    expect(html).not.toContain('banque:');
    expect(html).toContain('<hr>');
  });
});

describe('enDiapositives', () => {
  it('coupe au --- après une ligne vide, jamais dans le code ni sous un titre souligné', () => {
    expect(enDiapositives('# Un\n\n---\n\n# Deux\n\n---\n\nTrois')).toEqual(['# Un', '# Deux', 'Trois']);
    expect(enDiapositives('Titre\n---\ntexte')).toEqual(['Titre\n---\ntexte']);
    expect(enDiapositives('```\n\n---\n```')).toEqual(['```\n\n---\n```']);
    expect(rendreDiapositives('A\n\n---\n\nB')).toHaveLength(2);
  });
});
