// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

/**
 * **0.15.1 — la synchronisation des réglages ne croit que la session du socle.**
 * Le cookie `jmap_stalwart_ctx` se posait au nom que le navigateur choisissait :
 * sans session, on lisait — et l'on réécrivait — les réglages de n'importe qui.
 */
const adresse = vi.fn<() => Promise<string | null>>();
vi.mock('@/lib/identite/mode', () => ({ identiteDuSocle: () => true }));
vi.mock('@/lib/identite/adresse-de-la-session', () => ({ adresseDeLaSession: () => adresse() }));
vi.mock('@/lib/identite/en-assistance', () => ({ enAssistance: async () => false }));
vi.mock('@/lib/auth/session-secret', () => ({ hasSessionSecret: () => true }));
vi.mock('@/lib/admin/config-manager', () => ({ configManager: { get: () => true, ensureLoaded: async () => undefined } }));
const charger = vi.fn(async () => ({ theme: 'dark' }));
vi.mock('@/lib/settings-sync', () => ({ loadUserSettings: () => charger(), saveUserSettings: vi.fn(), deleteUserSettings: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));

const { GET } = await import('@/app/api/settings/route');
const demande = (qui: string) =>
  new NextRequest('https://az.mpstar.ma/api/settings', { headers: { 'x-settings-username': qui, 'x-settings-server': 'https://az.mpstar.ma' } });

describe('réglages synchronisés — l’identité du socle (0.15.1)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('sans session, personne : 403', async () => {
    adresse.mockResolvedValue(null);
    expect((await GET(demande('victime@mpstar.ma'))).status).toBe(403);
    expect(charger).not.toHaveBeenCalled();
  });

  it('une session ne lit que ses propres réglages', async () => {
    adresse.mockResolvedValue('moi@mpstar.ma');
    expect((await GET(demande('victime@mpstar.ma'))).status).toBe(403);
    expect((await GET(demande('Moi@mpstar.ma'))).status).toBe(200);
  });
});
