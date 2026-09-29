import { describe, expect, it } from 'vitest';
import { tiptapEnMarkdown } from '@/lib/sis/tiptap-markdown';

const doc = (...content: object[]) => ({ type: 'doc', content });
const p = (...content: object[]) => ({ type: 'paragraph', content });
const t = (text: string, marks?: string[]) => ({ type: 'text', text, ...(marks ? { marks: marks.map((type) => ({ type })) } : {}) });

describe('du texte riche au Markdown', () => {
  it('titres, gras, italique, code', () => {
    expect(tiptapEnMarkdown(doc({ type: 'heading', attrs: { level: 2 }, content: [t('Exercice 1')] }, p(t('Soit '), t('f', ['italic']), t(' une fonction '), t('continue', ['bold']), t(' ; voir '), t('f(x)', ['code']))))).toBe(
      '## Exercice 1\n\nSoit *f* une fonction **continue** ; voir `f(x)`\n'
    );
  });

  it('les formules : en ligne $…$, en bloc $$…$$', () => {
    expect(tiptapEnMarkdown(doc(p(t('Calculer '), { type: 'inlineMath', attrs: { latex: '\\int_0^1 x^2\\,dx' } }, t('.')), { type: 'blockMath', attrs: { latex: '\\sum_{n\\ge 1} \\frac{1}{n^2}' } }))).toBe(
      'Calculer $\\int_0^1 x^2\\,dx$.\n\n$$\n\\sum_{n\\ge 1} \\frac{1}{n^2}\n$$\n'
    );
  });

  it('un dollar écrit dans le texte ne devient pas une formule', () => {
    expect(tiptapEnMarkdown(doc(p(t('Coût : 5 $ et 3 * 2'))))).toBe('Coût : 5 \\$ et 3 \\* 2\n');
  });

  it('listes numérotées et à puces, imbriquées', () => {
    const li = (...c: object[]) => ({ type: 'listItem', content: c });
    expect(
      tiptapEnMarkdown(doc({ type: 'orderedList', attrs: { start: 1 }, content: [li(p(t('Montrer que'))), li(p(t('En déduire')), { type: 'bulletList', content: [li(p(t('a')))] })] }))
    ).toBe('1. Montrer que\n2. En déduire\n\n   - a\n');
  });

  it('un tableau devient un tableau GFM', () => {
    const cell = (x: string) => ({ type: 'tableCell', content: [p(t(x))] });
    expect(tiptapEnMarkdown(doc({ type: 'table', content: [{ type: 'tableRow', content: [cell('x'), cell('f(x)')] }, { type: 'tableRow', content: [cell('0'), cell('1')] }] }))).toBe(
      '| x | f(x) |\n| --- | --- |\n| 0 | 1 |\n'
    );
  });

  it('un nœud inconnu rend son texte', () => {
    expect(tiptapEnMarkdown(doc({ type: 'signatureBlock', content: [p(t('texte gardé'))] }))).toBe('texte gardé\n');
  });

  it('rien : une chaîne vide', () => {
    expect(tiptapEnMarkdown(null)).toBe('');
  });
});
