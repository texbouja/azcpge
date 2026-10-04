import { beforeEach, describe, expect, it, vi } from 'vitest';

// 0.02.7 : en voir comme, une écriture passe la garde et se trace au nom de
// l'admin ; refusée par les droits, elle ne se trace pas.

const etat = { assiste: null as null | { par: string; pour: string }, ecrans: {} as Record<string, Record<string, string>> };
const traces: Array<Record<string, unknown>> = [];
vi.mock('next/server', () => ({ NextResponse: { json: (d: unknown, i?: { status?: number }) => ({ status: i?.status ?? 200, d }) } }));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: async () => ({ username: 'eleve@mpstar.ma' }) }));
vi.mock('@/lib/sis/session', () => ({ sessionSis: async () => ({ ok: true, roles: ['eleve'], ecrans: etat.ecrans }) }));
vi.mock('@/lib/sis/trace', () => ({ tracer: async (t: Record<string, unknown>) => void traces.push(t) }));
vi.mock('@/lib/identite/en-assistance', () => ({
  assistance: async () => etat.assiste,
  estUneEcriture: (m: string) => !['GET', 'HEAD', 'OPTIONS'].includes(m)
}));

const { exigerEcran } = await import('@/lib/sis/garde');
const requete = (method: string) => ({ method, headers: new Headers(), nextUrl: { pathname: '/api/sis/reclamations' } }) as never;

describe('la garde en voir comme', () => {
  beforeEach(() => {
    traces.length = 0;
    etat.assiste = { par: 'sisadmin@mpstar.ma', pour: 'eleve@mpstar.ma' };
    etat.ecrans = { reclamations: { deposer: 'ecriture' } };
  });

  it('une écriture permise passe, et se trace au nom de l’admin', async () => {
    const v = await exigerEcran(requete('POST'), 'reclamations', 'deposer', 'ecriture');
    expect(v.ok).toBe(true);
    expect(traces).toEqual([expect.objectContaining({ sujet: 'sisadmin@mpstar.ma', objet: 'voir_comme', objetId: 'eleve@mpstar.ma' })]);
  });

  it('une écriture que les droits refusent ne se trace pas', async () => {
    etat.ecrans = {};
    const v = await exigerEcran(requete('POST'), 'reclamations', 'deposer', 'ecriture');
    expect(v.ok).toBe(false);
    expect(traces).toEqual([]);
  });

  it('une lecture ne se trace pas', async () => {
    const v = await exigerEcran(requete('GET'), 'reclamations', 'deposer');
    expect(v.ok).toBe(true);
    expect(traces).toEqual([]);
  });

  it('hors assistance, rien ne se trace ici', async () => {
    etat.assiste = null;
    expect((await exigerEcran(requete('POST'), 'reclamations', 'deposer', 'ecriture')).ok).toBe(true);
    expect(traces).toEqual([]);
  });
});
