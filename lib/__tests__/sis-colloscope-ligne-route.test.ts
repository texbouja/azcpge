import { describe, it, expect, vi, beforeEach } from 'vitest';

// Corriger une ligne du colloscope : le garde d'abord, la ligne ensuite ; un
// groupe que personne ne porte se refuse sans rien écrire.

vi.mock('next/server', () => ({
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({ status: init?.status ?? 200, json: async () => data })
  }
}));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/sis/trace', () => ({ tracer: async () => undefined }));

const etat = {
  garde: true,
  ligne: null as Record<string, unknown> | null,
  ecrites: [] as unknown[]
};

vi.mock('@/lib/sis/garde', () => ({
  exigerEcran: async () =>
    etat.garde
      ? { ok: true, garde: { adresse: 'staff@mpstar.ma', session: { roles: ['staff'] } } }
      : { ok: false, reponse: { status: 404 } }
}));
vi.mock('@/lib/sis/rattrapage-en-base', () => ({ groupesDeLaClasse: async () => ['G1', 'G2'] }));
vi.mock('@/lib/sis/colloscope-en-base', () => ({
  laLigne: async () => etat.ligne,
  corrigerLaLigne: async (_tx: unknown, id: string, colloscopeId: string, ligne: unknown) => etat.ecrites.push({ id, colloscopeId, ligne })
}));
vi.mock('@/db/client', () => {
  let appel = 0;
  const chaine: Record<string, unknown> = {};
  chaine.select = () => chaine;
  // Les matières, puis les colleurs.
  chaine.from = () => (appel++ % 2 === 0 ? Promise.resolve([{ id: 'mathematiques' }]) : chaine);
  chaine.where = () => Promise.resolve([{ id: 'p1' }]);
  chaine.transaction = async (f: (tx: unknown) => Promise<unknown>) => f({});
  return { baseSis: () => chaine };
});

const { PUT } = await import('@/app/api/sis/colloscope/lignes/[id]/route');
const requete = (corps: unknown) => ({ json: async () => corps }) as unknown as Parameters<typeof PUT>[0];
const ctx = { params: Promise.resolve({ id: 'l1' }) };
const corps = (rotation: string[]) => ({
  rotation,
  creneaux: [{ id: 'c1', matiereId: 'mathematiques', colleurId: 'p1', jour: 1, debut: '12:00', salle: 'S1' }]
});

describe('corriger une ligne du colloscope', () => {
  beforeEach(() => {
    etat.garde = true;
    etat.ligne = { colloscopeId: 'k1', classeId: 'c', annee: '2026-2027', colonnes: 2, rang: 3, creneaux: new Set(['c1']) };
    etat.ecrites = [];
  });

  it('hors du rôle, 404', async () => {
    etat.garde = false;
    expect((await PUT(requete(corps(['G1', 'G2'])), ctx)).status).toBe(404);
    expect(etat.ecrites).toEqual([]);
  });

  it('une ligne inconnue, 404', async () => {
    etat.ligne = null;
    expect((await PUT(requete(corps(['G1', 'G2'])), ctx)).status).toBe(404);
  });

  it('un groupe que personne ne porte, 400 et rien d’écrit', async () => {
    const r = await PUT(requete(corps(['G1', 'G7'])), ctx);
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: 'groupe_colle_inconnu', champs: ['rotation.1'] });
    expect(etat.ecrites).toEqual([]);
  });

  it('écrit la ligne lue', async () => {
    const r = await PUT(requete(corps(['g2', 'G1'])), ctx);
    expect(r.status).toBe(200);
    expect(etat.ecrites).toEqual([
      {
        id: 'l1',
        colloscopeId: 'k1',
        ligne: {
          rotation: ['G2', 'G1'],
          creneaux: [{ id: 'c1', matiereId: 'mathematiques', colleurId: 'p1', jour: 1, debut: '12:00', salle: 'S1' }]
        }
      }
    ]);
  });
});
