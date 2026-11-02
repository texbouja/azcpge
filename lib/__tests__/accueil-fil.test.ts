import { describe, expect, it } from 'vitest';
import { quandLisible } from '@/components/accueil/fil';

const MOTS = { aujourdhui: 'Aujourd’hui', hier: 'hier' };

describe('quandLisible (0.08)', () => {
  it('l’heure seule aujourd’hui, « hier » la veille, la date au-delà', () => {
    expect(quandLisible('2026-11-02T14:05', '2026-11-02T20:00', MOTS)).toBe('14:05');
    expect(quandLisible('2026-11-01T09:30', '2026-11-02T20:00', MOTS)).toBe('hier 09:30');
    expect(quandLisible('2026-10-28T09:30', '2026-11-02T20:00', MOTS)).toBe('28/10 09:30');
  });
  it('un jour sans heure se dit sans elle', () => {
    expect(quandLisible('2026-11-02', '2026-11-02T20:00', MOTS)).toBe('Aujourd’hui');
    expect(quandLisible('2026-11-01', '2026-11-02T08:00', MOTS)).toBe('hier');
    expect(quandLisible('2026-10-30', '2026-11-02T08:00', MOTS)).toBe('30/10');
  });
  it('la veille d’un premier du mois', () => {
    expect(quandLisible('2026-10-31T23:10', '2026-11-01T07:00', MOTS)).toBe('hier 23:10');
  });
});
