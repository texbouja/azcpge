import { describe, expect, it } from 'vitest';
import { collesEntre, moyenneDeColles } from '@/lib/sis/colles-suivi';

describe('la moyenne de colles', () => {
  it('sur 20, chaque note ramenée à son barème, à poids égaux', () => {
    expect(moyenneDeColles([{ note: 15, bareme: 20, absent: false }, { note: 8, bareme: 10, absent: false }])).toBe(15.5);
  });
  it('un absent sort du calcul : il n’a pas zéro', () => {
    expect(moyenneDeColles([{ note: 12, bareme: 20, absent: false }, { note: null, bareme: 20, absent: true }])).toBe(12);
  });
  it('sans colle notée, pas de moyenne', () => {
    expect(moyenneDeColles([])).toBeNull();
    expect(moyenneDeColles([{ note: null, bareme: 20, absent: true }])).toBeNull();
  });
  it('au centième', () => {
    expect(moyenneDeColles([{ note: 13, bareme: 20, absent: false }, { note: 14, bareme: 20, absent: false }, { note: 14, bareme: 20, absent: false }])).toBe(13.67);
  });
  it('un barème nul (matière sans grille) n’entre pas', () => {
    expect(moyenneDeColles([{ note: 0, bareme: 0, absent: false }])).toBeNull();
  });
});

describe('les colles d’un trimestre', () => {
  it('bornes incluses', () => {
    const c = [{ jour: '2026-09-28' }, { jour: '2026-12-18' }, { jour: '2026-12-19' }];
    expect(collesEntre(c, '2026-09-01', '2026-12-18')).toEqual([{ jour: '2026-09-28' }, { jour: '2026-12-18' }]);
  });
});
