import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));
const { trierLesBulletins } = await import('../conseil-tenu');

/** **Le tri de la grille du conseil** (27 nov. 2026). */
const b = (eleve: string, triAlphabetique: string, generale: number | null, maths: number | null, dispense = false) => ({
  eleve,
  triAlphabetique,
  moyenneGenerale: generale,
  matieres: [{ matiereId: 'maths', moyenne: maths, dispense }],
});
const liste = [b('Sami ADIB', 'ADIB Sami', 15.5, 14), b('Aya ABY', 'ABY Aya', null, null), b('Haytham ABDI', 'ABDI Haytham', 15.6, 17), b('Omar ZAKI', 'ZAKI Omar', 9, 12, true)];
const noms = (x: typeof liste) => x.map((y) => y.eleve.split(' ')[1]);

describe('trierLesBulletins', () => {
  it('l’alphabet, par le nom, dans les deux sens', () => {
    expect(noms(trierLesBulletins(liste, 'eleve:asc'))).toEqual(['ABDI', 'ABY', 'ADIB', 'ZAKI']);
    expect(noms(trierLesBulletins(liste, 'eleve:desc'))).toEqual(['ZAKI', 'ADIB', 'ABY', 'ABDI']);
  });
  it('une moyenne : sans moyenne ni dispensé, en bas dans les deux sens', () => {
    expect(noms(trierLesBulletins(liste, 'generale:desc'))).toEqual(['ABDI', 'ADIB', 'ZAKI', 'ABY']);
    expect(noms(trierLesBulletins(liste, 'generale:asc'))).toEqual(['ZAKI', 'ADIB', 'ABDI', 'ABY']);
    expect(noms(trierLesBulletins(liste, 'maths:desc'))).toEqual(['ABDI', 'ADIB', 'ABY', 'ZAKI']);
  });
  it('sans tri, l’ordre servi', () => {
    expect(trierLesBulletins(liste, '')).toBe(liste);
  });
});
