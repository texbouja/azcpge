import { describe, expect, it, vi } from 'vitest';

const appels = vi.fn();
vi.mock('@/lib/browser-navigation', () => ({
  apiFetch: async (url: string) => {
    appels(url);
    await new Promise((r) => setTimeout(r, 10));
    return { ok: true, json: async () => ({ compte: 'c', racines: ['r'], ancetres: [] }) };
  }
}));
vi.mock('@/lib/auth/active-account-slot', () => ({ getActiveAccountSlotHeaders: () => ({}) }));

const { racinesDuCentre } = await import('@/lib/files/racines-du-navigateur');

describe('les racines du Drive du centre, côté navigateur (0.42.2)', () => {
  it('dix comptes qui les demandent à la fois : une seule demande', async () => {
    const lues = await Promise.all(Array.from({ length: 10 }, () => racinesDuCentre()));
    expect(appels).toHaveBeenCalledTimes(1);
    expect(lues.every((l) => l?.compte === 'c')).toBe(true);
    // Gardées ensuite : aucune nouvelle demande.
    await racinesDuCentre();
    expect(appels).toHaveBeenCalledTimes(1);
  });
});
