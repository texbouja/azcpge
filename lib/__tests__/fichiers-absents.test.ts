import { describe, expect, it, vi } from 'vitest';

const reponse = vi.fn();
vi.mock('@/lib/stalwart/jmap-server', () => ({ serverStalwartJmap: (...a: unknown[]) => reponse(...a) }));

import { absents } from '@/lib/lms/fichiers';

const creds = { serverUrl: 'x', authHeader: 'y', username: 'u', hasSessionCookie: false, slot: 0 } as never;

describe('les nœuds déclarés absents (0.42, lot 9)', () => {
  it('rend ce que Stalwart déclare absent', async () => {
    reponse.mockResolvedValueOnce([['FileNode/get', { list: [], notFound: ['d'] }, 'g']]);
    expect(await absents(creds, 'c', ['d'])).toEqual(['d']);
  });
  it('un nœud présent n’est pas absent', async () => {
    reponse.mockResolvedValueOnce([['FileNode/get', { list: [{ id: 'd', name: 'x' }], notFound: [] }, 'g']]);
    expect(await absents(creds, 'c', ['d'])).toEqual([]);
  });
  it('une erreur ne passe jamais pour une absence', async () => {
    reponse.mockResolvedValueOnce([['error', { type: 'forbidden' }, 'g']]);
    await expect(absents(creds, 'c', ['d'])).rejects.toThrow('forbidden');
    reponse.mockResolvedValueOnce([['FileNode/get', { list: [] }, 'g']]);
    await expect(absents(creds, 'c', ['d'])).rejects.toThrow();
  });
});
