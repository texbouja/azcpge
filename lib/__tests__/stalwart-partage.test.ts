import { beforeEach, describe, expect, it, vi } from 'vitest';

const reponses: unknown[][] = [];
vi.mock('@/lib/stalwart/jmap-api', () => ({ fetchJmapSession: vi.fn(async () => ({ primaryAccounts: { 'urn:stalwart:jmap': 'b' } })) }));
vi.mock('@/lib/stalwart/jmap-server', () => ({ serverStalwartJmap: vi.fn(async () => [reponses.shift()]) }));

import { lirePlafond, poserPlafond } from '@/lib/stalwart/partage';

const creds = { serverUrl: 'https://mail.example.com', authHeader: 'Basic x', trusted: false } as never;

describe('le plafond des destinataires', () => {
  beforeEach(() => {
    reponses.length = 0;
  });

  it('se lit dans le singleton', async () => {
    reponses.push(['x:Sharing/get', { list: [{ id: 'singleton', maxShares: 32 }] }, 'g']);
    expect(await lirePlafond(creds)).toBe(32);
  });

  it('se pose ; un compte sans droit est refusé comme tel', async () => {
    reponses.push(['x:Sharing/set', { updated: { singleton: null } }, 's'], ['x:Action/set', { created: { r: { id: 'x' } } }, 'a']);
    await expect(poserPlafond(creds, 42)).resolves.toBeUndefined();
    expect(reponses).toHaveLength(0);
    reponses.push(['error', { type: 'forbidden' }, 's']);
    await expect(poserPlafond(creds, 42)).rejects.toMatchObject({ code: 'sans_droit' });
    reponses.push(['x:Sharing/set', { notUpdated: { singleton: { type: 'invalidProperties' } } }, 's']);
    await expect(poserPlafond(creds, 0)).rejects.toMatchObject({ code: 'refuse' });
  });
});
