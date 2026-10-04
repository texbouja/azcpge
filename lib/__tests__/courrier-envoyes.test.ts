import { describe, expect, it, vi } from 'vitest';

// Un courrier parti quitte les brouillons : rangé dans les envoyés, sans la
// marque de brouillon, une fois la soumission acceptée (comme le webmail).
const appels: unknown[][] = [];
vi.mock('@/lib/stalwart/jmap-api', () => ({ fetchJmapSession: async () => ({ primaryAccounts: { 'urn:ietf:params:jmap:mail': 'A' } }) }));
vi.mock('@/lib/wopi/files', () => ({ uploadFileBlob: vi.fn() }));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/stalwart/jmap-server', () => ({
  serverStalwartJmap: async (_c: unknown, calls: Array<[string, Record<string, unknown>, string]>) => {
    appels.push(calls);
    if (calls[0][0] === 'Identity/get') {
      return [
        ['Identity/get', { list: [{ id: 'I', email: 'scol@mpstar.ma' }] }, 'i'],
        ['Mailbox/query', { ids: ['BROUILLONS'] }, 'm'],
        ['Mailbox/query', { ids: ['ENVOYES'] }, 'n']
      ];
    }
    return [
      ['Email/set', { created: { message: { id: 'E' } } }, 'e'],
      ['EmailSubmission/set', { created: { envoi: { id: 'S' } } }, 's'],
      ['Email/set', { updated: { E: null } }, 's']
    ];
  }
}));

const { expedierCourrier } = await import('@/lib/sis/courrier');

describe('expedierCourrier', () => {
  it('la soumission range le courrier dans les envoyés', async () => {
    await expedierCourrier({ username: 'scol@mpstar.ma', serverUrl: 'x', authHeader: 'y' } as never, { destinataire: 'e@mpstar.ma', sujet: 's', corps: 'c' });
    const envoi = appels[1] as Array<[string, Record<string, unknown>, string]>;
    const soumission = envoi.find((c) => c[0] === 'EmailSubmission/set')![1];
    expect(soumission.onSuccessUpdateEmail).toEqual({ '#envoi': { mailboxIds: { ENVOYES: true }, 'keywords/$draft': null } });
    const brouillon = envoi.find((c) => c[0] === 'Email/set')![1] as { create: { message: { mailboxIds: Record<string, boolean> } } };
    expect(brouillon.create.message.mailboxIds).toEqual({ BROUILLONS: true });
  });
});
