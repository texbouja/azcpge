import { describe, it, expect, vi, beforeEach } from 'vitest';

// Publier un colloscope : il s'intègre d'abord ; l'avis part, puis la
// publication s'écrit. Un avis qui échoue ne publie rien.

vi.mock('next/server', () => ({
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({ status: init?.status ?? 200, json: async () => data })
  }
}));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/sis/trace', () => ({ tracer: async () => undefined }));
vi.mock('@/lib/sis/republier-apres', () => ({ republierApres: async () => undefined }));
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: async () => ({ username: 'staff@mpstar.ma' }) }));
vi.mock('@/lib/sis/garde', () => ({
  exigerEcran: async () => ({ ok: true, garde: { adresse: 'staff@mpstar.ma', session: { roles: ['staff'] } } })
}));
vi.mock('@/lib/sis/configuration', () => ({ ConfigurationIncomplete: class {}, lireLaConfiguration: async () => ({ fuseau: 'x' }) }));
vi.mock('@/lib/sis/horloge', () => ({ anneeScolaire: () => '2026-2027', jourDuCentre: () => '2026-09-27', heureMuraleDuCentre: () => '2026-09-27T10:00' }));

const etat = {
  colloscope: null as Record<string, unknown> | null,
  courrier: vi.fn(),
  publications: [] as unknown[],
  integrations: 0,
  depuis: undefined as string | undefined,
  sansFenetre: false
};

vi.mock('@/lib/sis/courrier', () => ({ expedierCourrier: (...a: unknown[]) => etat.courrier(...a) }));
vi.mock('@/lib/sis/colloscope-en-base', () => {
  class IntegrationImpossible extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  }
  return {
    IntegrationImpossible,
    colloscopesDeLAnnee: async () => (etat.colloscope ? [etat.colloscope] : []),
    porteeDuGeste: (depuis: string) => ({ depuis }),
    bilanDeColle: () => ({ classes: [], chevauchements: [] }),
    integrerLeColloscope: async (_b: unknown, _c: unknown, _a: unknown, _i: unknown, options: { portee?: { depuis: string } } = {}) => {
      if (etat.sansFenetre) throw new IntegrationImpossible('fenetre_absente');
      etat.integrations++;
      etat.depuis = options.portee?.depuis;
      return {
        poser: [{ debut: '2026-10-14 12:00:00', colleurId: 'p1', groupeColle: 'G1' }],
        corriger: [{ id: 's9', voulue: { debut: '2026-10-08 17:00:00', colleurId: 'p2', groupeColle: 'G1' } }],
        retirer: [],
        detacher: [],
        inchangees: 0
      };
    }
  };
});
vi.mock('@/db/client', () => {
  let appel = 0;
  const chaine: Record<string, unknown> = {};
  for (const m of ['select', 'selectDistinct', 'from', 'innerJoin']) chaine[m] = () => chaine;
  // Les colleurs, puis les élèves.
  chaine.where = () => Promise.resolve(appel++ % 2 === 0 ? [{ id: 'p1', email: 'colleur@mpstar.ma' }] : [{ email: 'a@mpstar.ma', groupe: 'G1' }, { email: 'b@mpstar.ma', groupe: 'G1' }, { email: 'c@mpstar.ma', groupe: 'G2' }]);
  chaine.update = () => ({ set: (v: unknown) => ({ where: async () => etat.publications.push(v) }) });
  (chaine as { _reset: unknown })._reset = () => (appel = 0);
  return { baseSis: () => chaine };
});

const { baseSis } = await import('@/db/client');
const { PUT } = await import('@/app/api/sis/colloscope/[classeId]/publication/route');
const requete = (corps: unknown) =>
  ({ json: async () => corps, headers: new Headers({ host: 'az.mpstar.ma', 'x-forwarded-proto': 'https' }), nextUrl: { searchParams: new URLSearchParams() } }) as unknown as Parameters<typeof PUT>[0];
const ctx = { params: Promise.resolve({ classeId: 'c1' }) };

describe('publier un colloscope', () => {
  beforeEach(() => {
    (baseSis() as unknown as { _reset: () => void })._reset();
    etat.courrier = vi.fn(async () => undefined);
    etat.publications = [];
    etat.integrations = 0;
    etat.sansFenetre = false;
    etat.colloscope = {
      classeId: 'c1',
      classe: 'MP1',
      modifieLe: '2026-09-27T08:00:00.000Z',
      integreLe: '2026-09-27T09:00:00.000Z',
      lignes: [{ rang: 1, rotation: ['G1'], creneaux: [{ matiere: 'Maths', colleurId: 'p1', colleur: 'DUPONT', jour: 1, debut: '12:00', salle: null }] }]
    };
  });

  it('un colloscope inconnu, 404', async () => {
    etat.colloscope = null;
    expect((await PUT(requete({}), ctx)).status).toBe(404);
  });

  it('sans période de colle, refusé : ni intégration, ni avis', async () => {
    etat.sansFenetre = true;
    const r = await PUT(requete({}), ctx);
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: 'fenetre_absente' });
    expect(etat.courrier).not.toHaveBeenCalled();
    expect(etat.publications).toEqual([]);
  });

  it('non intégré : Publier intègre d’abord', async () => {
    etat.colloscope = { ...etat.colloscope, integreLe: null };
    expect((await PUT(requete({}), ctx)).status).toBe(200);
    expect(etat.integrations).toBe(1);
    // Le passé ne bouge pas : l'intégration part de l'heure du geste.
    expect(etat.depuis).toBe('2026-09-27 10:00');
  });

  it('Mes colles, à la semaine de la première colle changée de chacun ; rien au staff, puis publie', async () => {
    const r = await PUT(requete({}), ctx);
    expect(await r.json()).toEqual({ publie: true, colleurs: 1, eleves: 3 });
    expect(etat.courrier).toHaveBeenCalledTimes(3);
    // Le colleur : sa colle posée le 14, pas celle d'un autre le 8.
    expect(etat.courrier).toHaveBeenCalledWith(expect.anything(), {
      destinataire: 'colleur@mpstar.ma',
      sujet: 'Colloscope — MP1',
      corps: 'https://az.mpstar.ma/lms/colles?du=2026-10-12',
      lien: '/lms/colles?du=2026-10-12'
    });
    // G1 : la première de ses colles changées, le 8.
    expect(etat.courrier).toHaveBeenCalledWith(expect.anything(), {
      copiesCachees: ['a@mpstar.ma', 'b@mpstar.ma'],
      sujet: 'Colloscope — MP1',
      corps: 'https://az.mpstar.ma/lms/colles?du=2026-10-05',
      lien: '/lms/colles?du=2026-10-05'
    });
    // G2 : rien de changé, l'écran sans semaine.
    expect(etat.courrier).toHaveBeenCalledWith(expect.anything(), {
      copiesCachees: ['c@mpstar.ma'],
      sujet: 'Colloscope — MP1',
      corps: 'https://az.mpstar.ma/lms/colles',
      lien: '/lms/colles'
    });
    expect(JSON.stringify(etat.courrier.mock.calls.map((c: unknown[]) => c[1]))).not.toContain('staff@mpstar.ma');
    expect(etat.publications).toHaveLength(1);
  });

  it('une simulation mène le colleur à ses simulations', async () => {
    etat.colloscope = { ...etat.colloscope, nature: 'simulation' };
    await PUT(requete({}), ctx);
    expect(etat.courrier).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ destinataire: 'colleur@mpstar.ma', lien: '/lms/simulations?du=2026-10-12' }));
  });

  it('un avis qui ne part pas ne publie rien', async () => {
    etat.courrier = vi.fn(async () => {
      throw new Error('refus');
    });
    expect((await PUT(requete({}), ctx)).status).toBe(502);
    expect(etat.publications).toEqual([]);
  });

  it('dépublier ne prévient personne', async () => {
    expect(await (await PUT(requete({ publier: false }), ctx)).json()).toEqual({ publie: false });
    expect(etat.courrier).not.toHaveBeenCalled();
    expect(etat.publications).toEqual([{ publieLe: null, publiePar: null }]);
  });
});
