import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mes tâches : la personne qui demande, et elle seule ; la vue filtre ce que
// la liste rend.

vi.mock('next/server', () => ({
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({ status: init?.status ?? 200, json: async () => data })
  }
}));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/sis/garde', () => ({
  exigerEcran: async () => ({ ok: true, garde: { adresse: 'prof@mpstar.ma', session: { roles: ['tutor'] }, ecrit: () => true } })
}));
vi.mock('@/lib/sis/configuration', () => ({ ConfigurationIncomplete: class {}, lireLaConfiguration: async () => ({ fuseau: 'UTC', miseEnService: etat.lancement }) }));
vi.mock('@/db/client', () => {
  const chaine: Record<string, unknown> = {};
  for (const m of ['select', 'from', 'where']) chaine[m] = () => chaine;
  chaine.limit = async () => [{ demonstration: etat.demonstration }];
  return { baseSis: () => chaine, clientSis: () => ({}) };
});

const etat = { personne: 'p1' as string | null, lancement: null as string | null, demonstration: false };
const lectures = {
  appels: vi.fn(async () => [
    { id: 's1', debut: '2026-10-06 10:00:00', appelLe: null, classeId: 'c', classe: 'MPSI1', matiere: 'Maths', destinataireId: 'p1', destinataireEmail: 'p@x', prenom: 'P', nom: 'N' },
    { id: 's0', debut: '2026-10-02 10:00:00', appelLe: null, classeId: 'c', classe: 'MPSI1', matiere: 'Maths', destinataireId: 'p1', destinataireEmail: 'p@x', prenom: 'P', nom: 'N' }
  ]),
  cahier: vi.fn(async () => []),
  planches: vi.fn(async () => []),
  rapports: vi.fn(async () => []),
  programme: vi.fn(async () => [])
};
vi.mock('@/lib/lms/groupes-en-base', () => ({ personneParAdresse: async () => etat.personne }));
vi.mock('@/lib/taches-dues/appel', () => ({ seancesDeLAppel: (...a: unknown[]) => lectures.appels(...(a as [])) }));
vi.mock('@/lib/taches-dues/cahier', () => ({ seancesDuCahier: (...a: unknown[]) => lectures.cahier(...(a as [])) }));
vi.mock('@/lib/taches-dues/planches', () => ({ collesAPlancher: (...a: unknown[]) => lectures.planches(...(a as [])) }));
vi.mock('@/lib/taches-dues/rapports', () => ({ rapportsDeLaSemaine: (...a: unknown[]) => lectures.rapports(...(a as [])) }));
vi.mock('@/lib/sis/taches-personnelles', () => ({ tachesDeLaVue: async () => [], statutPersonnel: () => 'ouverte' }));
vi.mock('@/lib/taches-dues/programme', () => ({ coursDuProgramme: (...a: unknown[]) => lectures.programme(...(a as [])) }));
vi.mock('@/lib/taches-dues/simulations', () => ({ simulationsDeLaPersonne: async () => [], programmesDesSimulations: async () => [] }));

const { GET } = await import('@/app/api/sis/taches/route');
const requete = (q: string) => ({ nextUrl: { searchParams: new URLSearchParams(q) } }) as unknown as Parameters<typeof GET>[0];
const lire = async (q: string) => (await (await GET(requete(q))).json()) as { taches: Array<{ cle: string }>; du: string };

describe('GET /api/sis/taches', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-06T11:00:00Z'));
    etat.personne = 'p1';
    etat.lancement = null;
    etat.demonstration = false;
    for (const f of Object.values(lectures)) f.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it('lit les tâches de la personne qui demande, sur sept jours de retard et jusqu’à demain', async () => {
    await lire('');
    expect(lectures.appels).toHaveBeenCalledWith({}, expect.objectContaining({ responsable: 'p1', depuis: '2026-09-28 00:00:00', jusqua: '2026-10-08 00:00:00' }));
    expect(lectures.rapports).toHaveBeenCalledTimes(2);
  });

  it('la vue du jour rend tout ce qui attend, le retard compris', async () => {
    expect((await lire('vue=jour')).taches.map((t) => t.cle)).toEqual(['appel:s0', 'appel:s1']);
  });

  it('un autre jour ne rend que ses tâches', async () => {
    expect((await lire('vue=jour&du=2026-10-02')).taches.map((t) => t.cle)).toEqual(['appel:s0']);
    expect((await lire('vue=jour&du=2026-10-03')).taches).toEqual([]);
  });

  it('rien d’antérieur à la mise en service, sauf pour la démonstration', async () => {
    etat.lancement = '2026-10-04';
    await lire('');
    expect(lectures.appels).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ depuis: '2026-10-04 00:00:00' }));
    etat.demonstration = true;
    await lire('');
    expect(lectures.appels).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ depuis: '2026-09-28 00:00:00' }));
  });

  it('sans fiche, rien', async () => {
    etat.personne = null;
    expect((await lire('')).taches).toEqual([]);
    expect(lectures.appels).not.toHaveBeenCalled();
  });
});
