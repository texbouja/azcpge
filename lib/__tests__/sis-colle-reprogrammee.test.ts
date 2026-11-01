import { describe, it, expect, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: () => ({}) }));
const { lundisDe } = await import('@/lib/sis/colle-reprogrammee');

describe('les semaines d’une période (0.03.9)', () => {
  it('chaque lundi, de la semaine du premier jour à celle du dernier', () => {
    expect(lundisDe('2026-11-04', '2026-11-18')).toEqual(['2026-11-02', '2026-11-09', '2026-11-16']);
    expect(lundisDe('2026-11-02', '2026-11-02')).toEqual(['2026-11-02']);
    expect(lundisDe('2026-11-10', '2026-11-02')).toEqual([]);
  });
});
