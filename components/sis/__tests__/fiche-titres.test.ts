import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));
const { titresNumerotes } = await import('../fiche');

/** **Le titre numéroté** (25 nov. 2026) : des DS du même nom se distinguent, dans l'ordre des jours. */
describe('titresNumerotes', () => {
  it('numérote les homonymes par jour, tirets confondus ; un titre seul reste tel quel', () => {
    const t = titresNumerotes([
      { id: 'c', libelle: 'DS Maths - MP', jour: '2026-10-26' },
      { id: 'a', libelle: 'DS Maths — MP', jour: '2026-09-12' },
      { id: 'b', libelle: 'DS Maths — MP', jour: '2026-10-10' },
      { id: 'd', libelle: 'Concours blanc T1 — Maths — MP', jour: '2026-11-23' },
    ]);
    expect(Object.fromEntries(t)).toEqual({
      a: 'DS Maths — MP n° 1',
      b: 'DS Maths — MP n° 2',
      c: 'DS Maths - MP n° 3',
      d: 'Concours blanc T1 — Maths — MP',
    });
  });
});
