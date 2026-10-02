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

import { estUneEcriture } from '@/lib/identite/en-assistance';

describe('la lecture seule de l’assistance (0.16)', () => {
  it('toute méthode qui n’est pas une lecture est une écriture', () => {
    for (const m of ['POST', 'PUT', 'PATCH', 'DELETE', 'post']) expect(estUneEcriture(m)).toBe(true);
    for (const m of ['GET', 'HEAD', 'OPTIONS']) expect(estUneEcriture(m)).toBe(false);
  });
});
