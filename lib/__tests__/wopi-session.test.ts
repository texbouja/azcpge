import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

/** La fin de la session ferme l'éditeur (0.41, lot 4 — transposé de l'amont 204cd099). */
vi.mock('@/lib/auth/session-secret', () => ({ getSessionSecret: () => 'x'.repeat(32), hasSessionSecret: () => true }));
const vivante = vi.fn<(id: string) => Promise<boolean>>();
vi.mock('@/lib/wopi/porteur', () => ({
  sessionVivante: (id: string) => vivante(id),
  lireLePorteur: async () => ({ adresse: 'prof@mpstar.ma', roles: ['tutor'], ferme: false }),
  droitsDuPorteur: () => ({ ouvrir: true, ecrire: true }),
  contexteDuPorteur: async () => ({ serverUrl: 'http://stalwart', authHeader: 'Bearer frais', trusted: true }),
}));

const { mintWopiToken } = await import('@/lib/wopi/token');
const { wopiContext } = await import('@/lib/wopi/request');
const { idWopi } = await import('@/lib/wopi/identifiant');

const fichier = idWopi('c1', 'n1');
const appel = (session?: string) => {
  const { token } = mintWopiToken({ serverUrl: 'http://stalwart', sujet: 'u1', ...(session ? { session } : {}), username: 'prof@mpstar.ma', accountId: 'c1', fileId: fichier, canWrite: true, origin: 'https://az.mpstar.ma' });
  return wopiContext(new NextRequest(`https://az.mpstar.ma/api/wopi/files/${fichier}?access_token=${token}`), fichier);
};

describe('le laissez-passer et la session qui l’a ouvert', () => {
  beforeEach(() => vivante.mockReset());
  it('la session déconnectée : plus rien', async () => {
    vivante.mockResolvedValue(false);
    expect(await appel('s1')).toBeNull();
    expect(vivante).toHaveBeenCalledWith('s1');
  });
  it('la session vivante : l’éditeur travaille', async () => {
    vivante.mockResolvedValue(true);
    expect((await appel('s1'))?.payload.username).toBe('prof@mpstar.ma');
  });
  it('un laissez-passer d’avant, sans session, vaut jusqu’à son terme', async () => {
    expect(await appel()).not.toBeNull();
    expect(vivante).not.toHaveBeenCalled();
  });
});
