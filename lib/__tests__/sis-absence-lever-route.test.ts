import { describe, it, expect, vi, beforeEach } from 'vitest';

// Lever une absence (0.03.4) : l'élève redevient présent, la trace le dit ;
// hors de portée, l'absence est introuvable.

vi.mock('next/server', () => ({
  NextResponse: { json: (data: unknown, init?: { status?: number }) => ({ status: init?.status ?? 200, json: async () => data }) }
}));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/sis/garde', () => ({
  exigerEcran: async () => ({ ok: true, garde: { adresse: 'scolarite@mpstar.ma', session: { roles: ['staff'] } } })
}));
vi.mock('@/lib/sis/configuration', () => ({ ConfigurationIncomplete: class {}, lireLaConfiguration: async () => ({ fuseau: 'x', delaiJustificationHeures: 48 }) }));

const etat = { absence: null as Record<string, unknown> | null, dansLaPortee: true, ecrit: null as Record<string, unknown> | null, traces: [] as string[] };

vi.mock('@/lib/sis/portee', () => ({
  porteeDeLaPersonne: async () => ({}),
  tientLeTemps: () => true,
  dansLaPortee: () => etat.dansLaPortee
}));
vi.mock('@/lib/sis/trace', () => ({ tracer: async (t: { detail: string }) => etat.traces.push(t.detail) }));
vi.mock('@/db/client', () => {
  const chaine: Record<string, unknown> = {};
  for (const m of ['select', 'from', 'innerJoin', 'leftJoin', 'where']) chaine[m] = () => chaine;
  chaine.limit = async () => (etat.absence ? [etat.absence] : []);
  chaine.update = () => ({ set: (v: Record<string, unknown>) => ({ where: async () => (etat.ecrit = v) }) });
  return { baseSis: () => chaine };
});

const { DELETE } = await import('@/app/api/sis/absences/[id]/route');
const ctx = { params: Promise.resolve({ id: 'p1' }) };
const requete = {} as Parameters<typeof DELETE>[0];

describe('lever une absence', () => {
  beforeEach(() => {
    etat.absence = { classeId: 'c1', classe: 'MP1', debut: '2026-10-20 08:00:00', matiere: 'Maths', nom: 'ALAMI', prenom: 'Aya' };
    etat.dansLaPortee = true;
    etat.ecrit = null;
    etat.traces = [];
  });

  it('l’élève redevient présent, la justification s’efface, la trace dit qui et quoi', async () => {
    const r = await DELETE(requete, ctx);
    expect(r.status).toBe(200);
    expect(etat.ecrit).toMatchObject({ presence: 'present', etat: 'constatee', motif: null, dateJustificatif: null });
    expect(etat.traces[0]).toContain('levée');
    expect(etat.traces[0]).toContain('MP1');
  });

  it('hors de portée ou inconnue : introuvable, rien ne s’écrit', async () => {
    etat.dansLaPortee = false;
    expect((await DELETE(requete, ctx)).status).toBe(404);
    etat.absence = null;
    expect((await DELETE(requete, ctx)).status).toBe(404);
    expect(etat.ecrit).toBeNull();
  });
});
