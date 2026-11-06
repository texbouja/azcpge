import { describe, expect, it } from 'vitest';
import { blocsParSens } from '@/lib/sis/blocs-par-sens';

// 6 nov. 2026 : le Markdown coupé là où son sens d'écriture change, pour Typst.
describe('les blocs par sens', () => {
  it('un texte sans écriture de droite à gauche reste d’une pièce', () => {
    expect(blocsParSens('# Titre\n\nSoit $f$.\n\n- a\n- b')).toEqual([{ texte: '# Titre\n\nSoit $f$.\n\n- a\n- b', sens: null }]);
  });
  it('coupe entre l’arabe et le français, en gardant chaque ligne', () => {
    const md = '## التمرين\n\nنعتبر $f$.\n\n- أولا\n- ثانيا\n\nSoit $f$.\n\n$$x^2$$\n\nعمل جيد.';
    const b = blocsParSens(md);
    expect(b.map((x) => x.sens)).toEqual(['rtl', 'ltr', 'rtl']);
    expect(b.map((x) => x.texte).join('\n')).toBe(md);
    // Une formule seule suit le bloc qui la précède.
    expect(b[1].texte).toContain('$$x^2$$');
  });
  it('une formule en tête ne décide pas', () => {
    expect(blocsParSens('$f$ دالة متصلة.').map((x) => x.sens)).toEqual(['rtl']);
  });
});
