import { describe, expect, it } from 'vitest';
import { sensDuTexte } from '@/lib/sis/sens-du-texte';

// 6 nov. 2026 : le sens d'écriture d'un bloc, à son premier caractère fort.
describe('le sens d’un texte', () => {
  it('l’arabe de droite à gauche, le français de gauche à droite', () => {
    expect(sensDuTexte('نعتبر الدالة')).toBe('rtl');
    expect(sensDuTexte('Soit la fonction')).toBe('ltr');
  });
  it('une formule en tête n’en décide pas', () => {
    expect(sensDuTexte('$f(x)=x^2$ دالة')).toBe('rtl');
    expect(sensDuTexte('$$\\int_0^1 f$$\nنعتبر')).toBe('rtl');
    expect(sensDuTexte('$f$ est continue')).toBe('ltr');
  });
  it('sans lettre, rien : le bloc garde le sens de son parent', () => {
    expect(sensDuTexte('')).toBeNull();
    expect(sensDuTexte('$x$ — 12')).toBeNull();
    expect(sensDuTexte('- ## > ')).toBeNull();
  });
});
