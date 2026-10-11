import { describe, expect, it } from 'vitest';
import { ligneDeLaCible } from '@/lib/lms/recherche-inverse';
import { rendreParBlocs } from '@/lib/lms/rendu-markdown';

const TEXTE = [
  '---', // 0
  'type: cours', // 1
  '---', // 2
  '', // 3
  '# Suites', // 4
  '', // 5
  'Soit $u$ une suite réelle.', // 6
  '', // 7
  '1. Montrer que **u** est bornée.', // 8
  '2. En déduire sa limite.', // 9
  '', // 10
  '| n | u_n |', // 11
  '| --- | --- |', // 12
  '| 0 | 1 |', // 13
  '| 1 | 0,5 |', // 14
  '', // 15
  'Soit $u$ une suite réelle.', // 16
  '', // 17
  '$$\\sum u_n$$' // 18
].join('\n');

/** La cible de chaque bloc, comme l'aperçu la forme. */
const cibles = () => {
  const vus = new Map<string, number>();
  return rendreParBlocs(TEXTE).map((b) => {
    const rang = vus.get(b.source) ?? 0;
    vus.set(b.source, rang + 1);
    return { source: b.source, rang };
  });
};

describe('ligneDeLaCible', () => {
  it('chaque bloc retrouve sa ligne, malgré l’en-tête YAML que le rendu retire', () => {
    expect(cibles().map((c) => ligneDeLaCible(TEXTE, c))).toEqual([4, 6, 8, 11, 16, 18]);
  });

  it('deux blocs identiques : le rang les distingue', () => {
    const [, premier, , , second] = cibles();
    expect(premier.source).toBe(second.source);
    expect(ligneDeLaCible(TEXTE, premier)).toBe(6);
    expect(ligneDeLaCible(TEXTE, second)).toBe(16);
  });

  it('dans une liste, l’élément cliqué ; dans un tableau, la rangée', () => {
    const [, , liste, tableau] = cibles();
    expect(ligneDeLaCible(TEXTE, { ...liste, extrait: 'En déduire sa' })).toBe(9);
    expect(ligneDeLaCible(TEXTE, { ...liste, extrait: 'Montrer que u est' })).toBe(8);
    expect(ligneDeLaCible(TEXTE, { ...tableau, extrait: '1 0,5' })).toBe(14);
  });

  it('un extrait qui ne se retrouve pas : le début du bloc', () => {
    const [, , liste] = cibles();
    expect(ligneDeLaCible(TEXTE, { ...liste, extrait: 'x² + y²' })).toBe(8);
  });

  it('les fins de ligne Windows, une source introuvable', () => {
    expect(ligneDeLaCible(TEXTE.replace(/\n/g, '\r\n'), { source: '# Suites', rang: 0 })).toBe(4);
    expect(ligneDeLaCible(TEXTE, { source: 'absent', rang: 0 })).toBeNull();
    expect(ligneDeLaCible(TEXTE, { source: '   ', rang: 0 })).toBeNull();
  });

  it('un bloc coupé par une source de la banque : sa première ligne le situe', () => {
    const texte = 'A\n<!-- banque: S#Planche 1 -->\nB';
    const [bloc] = rendreParBlocs(texte);
    expect(ligneDeLaCible(texte, { source: bloc.source, rang: 0 })).toBe(0);
  });
});
