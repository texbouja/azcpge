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
vi.mock('@/lib/sis/groupes-de-serie', () => ({ groupesPortesDe: async () => ['G1', 'G2'] }));
vi.mock('@/lib/sis/colloscope-en-base', () => ({
  laLigne: async () => etat.ligne,
  colleursDesMatieres: async () => [{ id: 'p1', nom: 'DUPONT Jean', matieres: ['mathematiques'] }],
  matieresDeColle: async () => [
    { id: 'mathematiques', nom: 'Maths' },
    { id: 'francais', nom: 'Français' }
  ],
  corrigerLaLigne: async (_tx: unknown, id: string, colloscopeId: string, ligne: unknown) => etat.ecrites.push({ id, colloscopeId, ligne })
}));
vi.mock('@/db/client', () => {
  const chaine: Record<string, unknown> = {};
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
    etat.ligne = { colloscopeId: 'k1', classeId: 'c', annee: '2026-2027', colonnes: 2, rang: 3, demonstration: false, creneaux: new Set(['c1']) };
    etat.ecrites = [];
  });

  it('hors du rôle, 404', async () => {
    etat.garde = false;
    expect((await PUT(requete(corps(['G1', 'G2'])), ctx)).status).toBe(404);
    expect(etat.ecrites).toEqual([]);
  });

  it('une ligne de la démonstration, hors de la démonstration, 404', async () => {
    etat.ligne = { ...etat.ligne, demonstration: true };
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

  it('un colleur qui ne colle pas la matière, 400', async () => {
    const r = await PUT(requete({ ...corps(['G1', 'G2']), creneaux: [{ id: 'c1', matiereId: 'francais', colleurId: 'p1' }] }), ctx);
    expect(await r.json()).toEqual({ error: 'colleur_hors_matiere', champs: ['creneaux.0.colleurId'] });
    expect(etat.ecrites).toEqual([]);
  });

  it('une matière sans colle, 400', async () => {
    const r = await PUT(requete({ ...corps(['G1', 'G2']), creneaux: [{ id: 'c1', matiereId: 'informatique' }] }), ctx);
    expect(await r.json()).toEqual({ error: 'matiere_inconnue', champs: ['creneaux.0.matiereId'] });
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
