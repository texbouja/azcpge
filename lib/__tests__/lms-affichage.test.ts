import { afterEach, describe, expect, it } from 'vitest';
import { heureMuraleEnMots, jourMuralEnMots } from '@/lib/lms/affichage';

const avant = process.env.TZ;
afterEach(() => {
  process.env.TZ = avant;
});

describe('une heure murale en mots (0.24)', () => {
  it('rend les chiffres reçus, quel que soit le fuseau de la machine', () => {
    for (const tz of ['UTC', 'Africa/Casablanca', 'Asia/Tokyo', 'America/Los_Angeles']) {
      process.env.TZ = tz;
      expect(heureMuraleEnMots('2026-09-30T20:47', 'fr-FR')).toBe('30 sept. 2026, 20:47');
      expect(jourMuralEnMots('2026-09-30T23:59', 'fr-FR')).toBe('30 sept. 2026');
    }
  });

  it('rend ce qu’elle ne sait pas lire tel quel', () => {
    expect(heureMuraleEnMots('bientôt', 'fr-FR')).toBe('bientôt');
  });
});
