import { describe, it, expect, vi, beforeEach } from 'vitest';

// Publier un rattrapage de colle : l'avis part d'abord, la publication ne
// s'écrit qu'ensuite. Un avis qui échoue ne publie rien.

vi.mock('next/server', () => ({
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({ status: init?.status ?? 200, json: async () => data })
  }
}));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/sis/trace', () => ({ tracer: async () => undefined }));
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: async () => ({ username: 'staff@mpstar.ma' }) }));
vi.mock('@/lib/sis/garde', () => ({
  exigerEcran: async () => ({ ok: true, garde: { adresse: 'staff@mpstar.ma', session: { roles: ['staff'] } } })
}));

const etat = {
  periode: null as Record<string, unknown> | null,
  face: null as Record<string, unknown> | null,
  classes: [] as string[],
  courrier: vi.fn(),
  publications: [] as unknown[],
  posees: [] as Array<{ groupes: string[]; colleurId: string; classeId: string }>,
  retraits: 0
};

vi.mock('@/lib/sis/seances-de-la-periode', () => ({
  retirerLesSeances: async () => {
    etat.retraits++;
    return 0;
  },
  poserLeRattrapage: async (_tx: unknown, r: { groupes: string[]; colleurId: string; classeId: string }) => {
    etat.posees.push(r);
    return r.groupes.length;
  }
}));

vi.mock('@/lib/sis/courrier', () => ({ expedierCourrier: (...a: unknown[]) => etat.courrier(...a) }));
vi.mock('@/lib/sis/devoir-en-base', () => ({ classesDeLaPeriode: async () => etat.classes }));
vi.mock('@/lib/sis/rattrapage-en-base', () => ({
  facesDesRattrapages: async () => (etat.face ? [etat.face] : []),
  elevesDesGroupes: async () => ['a@mpstar.ma', 'b@mpstar.ma']
}));

vi.mock('@/db/client', () => {
  let appel = 0;
  const reponses = () => [[etat.periode].filter(Boolean), [{ nom: 'MP*' }], [{ nom: 'Mathématiques' }], [{ email: 'colleur@mpstar.ma' }]];
  const chaine: Record<string, unknown> = {};
  for (const m of ['select', 'from', 'where']) chaine[m] = () => chaine;
  chaine.limit = () => Promise.resolve(reponses()[appel++ % 4]);
  chaine.update = () => ({ set: (v: unknown) => ({ where: async () => etat.publications.push(v) }) });
  chaine.transaction = async (f: (tx: unknown) => Promise<unknown>) => f(chaine);
  (chaine as { _reset: unknown })._reset = () => (appel = 0);
  return { baseSis: () => chaine };
});

const { baseSis } = await import('@/db/client');
const { PUT } = await import('@/app/api/sis/periodes/[id]/colle/route');
const requete = (corps: unknown) => ({ json: async () => corps }) as unknown as Parameters<typeof PUT>[0];
const ctx = { params: Promise.resolve({ id: 'r1' }) };

const pret = () => {
  etat.periode = { id: 'r1', type: 'colle', libelle: 'Rattrapage', annee: '2026-2027', matiereId: 'mathematiques', debutLe: '2026-11-19', finLe: '2026-11-19', heureDebut: '12:00', heureFin: '13:00' };
  etat.face = { periodeId: 'r1', groupes: ['G3'], colleurId: 'p1', colleur: 'TAIBI Mimoun', salle: null };
  etat.classes = ['c1'];
};

describe('publier un rattrapage de colle', () => {
  beforeEach(() => {
    (baseSis() as unknown as { _reset: () => void })._reset();
    etat.courrier = vi.fn(async () => undefined);
    etat.publications = [];
    etat.posees = [];
    etat.retraits = 0;
    pret();
  });

  it('refuse ce qui n’est pas une colle', async () => {
    etat.periode = { ...etat.periode, type: 'devoir' };
    expect((await PUT(requete({}), ctx)).status).toBe(404);
  });

  it('refuse un rattrapage incomplet, et dit quoi', async () => {
    etat.face = { ...etat.face, groupes: [], colleurId: null };
    const r = await PUT(requete({}), ctx);
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: 'rattrapage_incomplet', champs: ['groupes', 'colleurId'] });
    expect(etat.courrier).not.toHaveBeenCalled();
    expect(etat.publications).toEqual([]);
  });

  it('prévient le colleur et, en copie cachée, les élèves des groupes ; puis publie', async () => {
    const r = await PUT(requete({}), ctx);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ publie: true, prevenus: 2 });
    expect(etat.courrier).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      destinataire: 'colleur@mpstar.ma',
      copiesCachees: ['a@mpstar.ma', 'b@mpstar.ma']
    }));
    expect(etat.publications).toHaveLength(1);
    // Publié, il descend : une séance par groupe, au nom de son colleur.
    expect(etat.posees).toEqual([expect.objectContaining({ groupes: ['G3'], colleurId: 'p1', classeId: 'c1' })]);
  });

  it('dépublier retire ses séances, sans avis', async () => {
    const r = await PUT(requete({ publier: false }), ctx);
    expect(await r.json()).toEqual({ publie: false });
    expect(etat.retraits).toBe(1);
    expect(etat.courrier).not.toHaveBeenCalled();
  });

  it('un avis qui ne part pas ne publie rien', async () => {
    etat.courrier = vi.fn(async () => { throw new Error('refus'); });
    const r = await PUT(requete({}), ctx);
    expect(r.status).toBe(502);
    expect(etat.publications).toEqual([]);
    expect(etat.posees).toEqual([]);
  });
});
