import { describe, expect, it } from 'vitest';
import { correspond } from '@/lib/sis/filtre-texte';

describe('correspond', () => {
  const eleve = ['Yasmine', 'ALAMI', 'y.alami@mpstar.ma', 'MP2', '5/2', '06 12 34 56 78'];

  it('trouve par la classe', () => {
    expect(correspond('MP2', eleve)).toBe(true);
    expect(correspond('mp2', eleve)).toBe(true);
    expect(correspond('MPSI', eleve)).toBe(false);
  });

  it('exige chaque mot, dans n’importe quel champ', () => {
    expect(correspond('mp2 alami', eleve)).toBe(true);
    expect(correspond('mp2 bennani', eleve)).toBe(false);
  });

  it('ignore accents et casse', () => {
    expect(correspond('eleve', ['Élève'])).toBe(true);
    expect(correspond('ÉLÈVE', ['eleve'])).toBe(true);
  });

  it('ne fait pas de pont entre deux champs', () => {
    expect(correspond('alamiy', eleve)).toBe(false);
  });

  it('laisse tout passer sans mot', () => {
    expect(correspond('  ', eleve)).toBe(true);
  });
});
