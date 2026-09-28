import { beforeEach, describe, expect, it, vi } from 'vitest';

const reponses: Array<{ status: number; corps?: unknown }> = [];
const apiFetch = vi.fn(async () => {
  const r = reponses.shift() ?? { status: 500 };
  return { status: r.status, ok: r.status >= 200 && r.status < 300, json: async () => r.corps };
});
vi.mock('@/lib/browser-navigation', () => ({ apiFetch }));
vi.mock('@/lib/auth/active-account-slot', () => ({ getActiveAccountSlotHeaders: () => ({}) }));

describe('la session SIS après la connexion', () => {
  beforeEach(() => {
    vi.resetModules();
    apiFetch.mockClear();
    reponses.length = 0;
  });

  it('un 401 (page de connexion) ne se mémorise pas : la session se relit ensuite', async () => {
    const { useSisStore } = await import('@/stores/sis-store');
    reponses.push({ status: 401 }, { status: 200, corps: { roles: ['tutor'], ecrans: { edt: { consulter: 'lecture' } } } });
    await useSisStore.getState().charger();
    expect(useSisStore.getState().session).toBeNull();
    await useSisStore.getState().charger();
    expect(apiFetch).toHaveBeenCalledTimes(2);
    expect(useSisStore.getState().session?.roles).toEqual(['tutor']);
  });

  it('une session lue ne se relit pas : une seule requête par page', async () => {
    const { useSisStore } = await import('@/stores/sis-store');
    reponses.push({ status: 200, corps: { roles: ['eleve'], ecrans: {} } });
    await useSisStore.getState().charger();
    await useSisStore.getState().charger();
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });
});
