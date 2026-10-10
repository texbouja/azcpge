import { describe, expect, it } from 'vitest';
import { markdownEnTiptap, tiptapEnMarkdown } from '@/lib/sis/tiptap-markdown';

const allerRetour = (md: string) => tiptapEnMarkdown(markdownEnTiptap(md));

describe('du Markdown au texte riche, et retour', () => {
  it('une formule en ligne redevient une formule, pas du texte échappé', () => {
    const doc = markdownEnTiptap('Du texte avec math $X^2=-1$\n');
    expect(doc.content?.[0].content).toEqual([
      { type: 'text', text: 'Du texte avec math ' },
      { type: 'inlineMath', attrs: { latex: 'X^2=-1' } }
    ]);
  });

  it('les va-et-vient n’ajoutent rien (l’écueil de la première version)', () => {
    let md = 'Du texte avec math $X^2=-1$, un prix de 5 \\$ et un \\* seul.\n';
    for (let n = 0; n < 5; n++) md = allerRetour(md);
    expect(md).toBe('Du texte avec math $X^2=-1$, un prix de 5 \\$ et un \\* seul.\n');
  });

  const corpus = [
    '# Exercice 1\n\nSoit $f(x) = \\sum_{n \\ge 0} a_n x^n$.\n',
    '## Titre\n\nUn **gras**, un *italique*, du ~~barré~~, du `code` et un [lien](https://mpstar.ma).\n',
    '$$\n\\int_0^1 x^2\\,dx = \\frac{1}{3}\n$$\n',
    '1. Montrer que $f$ est continue.\n2. En déduire la limite.\n',
    '- un\n- deux\n\n  - trois\n',
    '> Une citation\n\n> - et une liste\n',
    '```python\nprint("x")\n```\n',
    '| x | f(x) |\n| --- | --- |\n| 0 | 1 |\n',
    'Ligne un  \nligne deux\n',
    '---\n',
    '![figure](https://exemple.ma/f.png)\n'
  ];
  it.each(corpus)('l’aller-retour rend ce qu’il a reçu : %j', (md) => {
    expect(allerRetour(md)).toBe(md);
  });

  it('une autre écriture se stabilise dès le premier passage', () => {
    for (const md of ['- un\n- deux\n  - trois\n', '> Une citation\n> sur deux lignes\n', '* a\n* b\n', '__gras__ et _italique_\n']) {
      const une = allerRetour(md);
      expect(allerRetour(une)).toBe(une);
    }
    expect(allerRetour('> Une citation\n> sur deux lignes\n')).toBe('> Une citation sur deux lignes\n');
  });

  it('les nœuds sont ceux de l’éditeur', () => {
    const doc = markdownEnTiptap('## T\n\n1. a\n\n$$x$$\n\n| a |\n| --- |\n| b |\n');
    expect(doc.content?.map((n) => n.type)).toEqual(['heading', 'orderedList', 'blockMath', 'table']);
    expect(doc.content?.[1]).toEqual({ type: 'orderedList', attrs: { start: 1 }, content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }] }] });
  });

  it('ce qui ne se reconnaît pas reste du texte', () => {
    expect(allerRetour('Un *seul astérisque et <b>du html</b>\n')).toBe('Un \\*seul astérisque et \\<b\\>du html\\</b\\>\n');
  });

  it('un document vide reste un paragraphe vide', () => {
    expect(markdownEnTiptap('')).toEqual({ type: 'doc', content: [{ type: 'paragraph' }] });
  });
});

describe('les inclusions, d’un éditeur à l’autre (0.32)', () => {
  it('une inclusion seule sur sa ligne fait l’aller-retour', () => {
    expect(allerRetour('Voir :\n\n![[figure.png]]\n\n![[sujet.pdf#2]]')).toBe('Voir :\n\n![[figure.png]]\n\n![[sujet.pdf#2]]\n');
  });

  it('la source d’une planche copiée ne se montre pas dans le texte riche', () => {
    expect(allerRetour('<!-- banque: S#Planche 1 -->\nCalculer.')).toBe('Calculer.\n');
  });
});

describe('les encadrés, d’un éditeur à l’autre (0.32.2)', () => {
  it('le marqueur [!type] survit à l’aller-retour', () => {
    expect(allerRetour('> [!theorem]- TVI\n> Soit $f$.')).toBe('> [!theorem]- TVI\n>\n> Soit $f$.\n');
  });
});
