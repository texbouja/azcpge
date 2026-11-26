import { describe, expect, it } from 'vitest';
import { numerosDesDevoirs } from '@/lib/sis/moyennes';

/** **Le titre des colonnes** (26 nov. 2026) : « DS n » dans l'ordre des jours ; « Colle » sans numéro. */
describe('numerosDesDevoirs', () => {
  it('numérote les DS par jour sur l’année, la moyenne de colles à part', () => {
    const n = numerosDesDevoirs([
      { id: 'b', jour: '2026-10-10' },
      { id: 'c', jour: '2026-11-20', source: 'colles' },
      { id: 'a', jour: '2026-09-12' },
      { id: 'd', jour: '2027-01-16', source: null },
    ]);
    expect(Object.fromEntries(n)).toEqual({ a: 1, b: 2, c: 'colle', d: 3 });
  });
});
