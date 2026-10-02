import { describe, expect, it } from 'vitest';
import { dureeDeLAccord } from '@/lib/identite/assistance';

describe('l’accord d’assistance (0.16)', () => {
  it('une heure par défaut, un jour au plus', () => {
    expect(dureeDeLAccord(undefined)).toBe(1);
    expect(dureeDeLAccord(0)).toBe(1);
    expect(dureeDeLAccord(4)).toBe(4);
    expect(dureeDeLAccord(72)).toBe(24);
    expect(dureeDeLAccord('abc')).toBe(1);
  });
});
