import { describe, it, expect, vi } from 'vitest';

// Un devoir porte sa matière : sans elle, ses notes n'ont pas de colonne au
// bulletin. La création comme la correction la refusent vide.

vi.mock('next/server', () => ({
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({ status: init?.status ?? 200, json: async () => data })
  }
}));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/sis/trace', () => ({ tracer: async () => undefined }));
// Les natures que la direction propose (0.03.10) : le devoir en est.
vi.mock('@/lib/sis/natures-en-base', () => ({ estProposee: async () => true, comportementsEnBase: async () => ({ interrompent: new Set(), posent: new Set(['devoir']), intervenant: new Set() }) }));
vi.mock('@/lib/sis/garde', () => ({
  exigerEcran: async () => ({ ok: true, garde: { adresse: 'staff@mpstar.ma', session: { roles: ['staff'] } } })
}));

const avant = {
  id: 'p1',
  annee: '2026-2027',
  libelle: 'DS Français — MP',
  type: 'devoir',
  debutLe: '2026-10-30',
  finLe: '2026-10-30',
  heureDebut: '08:00',
  heureFin: '12:00',
  etat: 'integree',
  matiereId: 'francais'
};

vi.mock('@/db/client', () => {
  const chaine: Record<string, unknown> = {};
  for (const m of ['select', 'from', 'where']) chaine[m] = () => chaine;
  chaine.limit = () => Promise.resolve([avant]);
  chaine.then = (ok: (v: unknown[]) => unknown) => Promise.resolve([]).then(ok);
  return { baseSis: () => chaine };
});

const { POST } = await import('@/app/api/sis/periodes/route');
const { PATCH } = await import('@/app/api/sis/periodes/[id]/route');
const requete = (corps: unknown) => ({ json: async () => corps }) as unknown as Parameters<typeof POST>[0];
const ctx = { params: Promise.resolve({ id: 'p1' }) };

describe('la matière d’un devoir', () => {
  it('la création d’un devoir sans matière est refusée', async () => {
    const r = await POST(
      requete({ libelle: 'DS Français-Philosophie', type: 'devoir', annee: '2026-2027', debutLe: '2026-10-30', finLe: '2026-10-30' })
    );
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: 'matiere_requise', champs: ['matiereId'] });
  });

  it('la correction qui retire la matière d’un devoir est refusée', async () => {
    const r = await PATCH(requete({ libelle: 'DS Français-Philosophie', matiereId: '' }), ctx);
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: 'matiere_requise', champs: ['matiereId'] });
  });
});
