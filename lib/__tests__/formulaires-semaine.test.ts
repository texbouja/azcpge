import { describe, expect, it } from 'vitest';
import { plusUneSemaine } from '@/lib/formulaires/semaine';

describe('la duplication d’un formulaire — une semaine plus tard', () => {
  it('garde l’heure murale, passe les mois et les années', () => {
    expect(plusUneSemaine('2026-11-19T07:00')).toBe('2026-11-26T07:00');
    expect(plusUneSemaine('2026-11-28T20:00')).toBe('2026-12-05T20:00');
    expect(plusUneSemaine('2026-12-29T08:30')).toBe('2027-01-05T08:30');
    expect(plusUneSemaine(null)).toBeNull();
    expect(plusUneSemaine('n’importe quoi')).toBeNull();
  });
});
