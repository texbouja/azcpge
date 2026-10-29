import { describe, it, expect, vi, beforeEach } from 'vitest';

// Reprogrammer une colle pour une semaine (0.03.3, lot C3) : ni le passé ni
// ce qui a servi ; l'aperçu n'écrit rien ; l'avis va au colleur et au
// groupe seuls, et seulement si le colloscope est publié.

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
vi.mock('@/lib/sis/horloge', () => ({ anneeScolaire: () => '2026-2027', jourDuCentre: () => '2026-10-24', heureMuraleDuCentre: () => '2026-10-24T10:00' }));

const colle = { creneauId: 'k1', lundi: '2026-10-26', jour: '2026-10-27', debut: '2026-10-27 12:00:00', matiere: 'Maths', groupeColle: 'G3', colleurId: 'p1', colleur: 'DUPONT', salle: 'S1', etat: 'a_lieu' };
const etat = {
  publie: true,
  servie: false,
  colle: colle as typeof colle | undefined,
  ecritures: [] as string[],
  integrations: [] as Array<{ apercu?: boolean; portee?: unknown }>,
  courrier: vi.fn()
};

vi.mock('@/lib/sis/courrier', () => ({ expedierCourrier: (...a: unknown[]) => etat.courrier(...a) }));
vi.mock('@/lib/sis/colloscope-en-base', () => ({
  IntegrationImpossible: class extends Error {},
  colloscopesDeLAnnee: async () => [{ classeId: 'c1', classe: 'MP1', publieLe: etat.publie ? new Date() : null, lignes: [{ creneaux: [{ id: 'k1' }] }] }],
  collesDeLaClasse: async () => ({ semaine: etat.colle ? [etat.colle] : [] }),
  colleAServi: async () => etat.servie,
  reprogrammationsDe: async () => [],
  porteeDuGeste: (depuis: string, lundi: string) => ({ depuis, au: lundi }),
  bilanDeColle: () => ({ classes: [], chevauchements: [] }),
  integrerLeColloscope: async (_b: unknown, _c: unknown, _a: unknown, _i: unknown, o: { apercu?: boolean; portee?: unknown }) => {
    etat.integrations.push(o);
    return { poser: [], corriger: [{}], retirer: [], detacher: [], inchangees: 0 };
  }
}));
vi.mock('@/db/client', () => {
  const chaine: Record<string, unknown> = {};
  for (const m of ['select', 'selectDistinct', 'from', 'innerJoin']) chaine[m] = () => chaine;
  chaine.where = () => Object.assign(Promise.resolve([{ id: 'p2', email: 'x@mpstar.ma' }]), { limit: async () => [{ id: 'p2' }] });
  chaine.insert = () => ({ values: () => ({ onConflictDoUpdate: async () => etat.ecritures.push('pose') }) });
  chaine.delete = () => ({ where: async () => etat.ecritures.push('retire') });
  return { baseSis: () => chaine };
});

const { PUT, DELETE } = await import('@/app/api/sis/colloscope/[classeId]/semaine/route');
const requete = (corps: unknown, query = '') =>
  ({ json: async () => corps, nextUrl: { searchParams: new URLSearchParams(query) } }) as unknown as Parameters<typeof PUT>[0];
const ctx = { params: Promise.resolve({ classeId: 'c1' }) };
const deplacer = { creneauId: 'k1', semaine: '2026-10-26', jour: 4, debut: '16:00', salle: 'S2', colleurId: 'p2' };

describe('reprogrammer une colle pour une semaine', () => {
  beforeEach(() => {
    etat.publie = true;
    etat.servie = false;
    etat.colle = colle;
    etat.ecritures = [];
    etat.integrations = [];
    etat.courrier = vi.fn(async () => undefined);
  });

  it('déplace la colle, intègre la semaine seule, prévient', async () => {
    const r = await PUT(requete(deplacer), ctx);
    expect(r.status).toBe(200);
    expect(etat.ecritures).toEqual(['pose']);
    expect(etat.integrations).toEqual([{ portee: { depuis: '2026-10-24 10:00', au: '2026-10-26' } }]);
    expect(etat.courrier).toHaveBeenCalledTimes(1);
    expect(etat.courrier.mock.calls[0][1]).toMatchObject({ destinataire: 'staff@mpstar.ma', sujet: 'Colle déplacée — MP1 · Maths · G3' });
  });

  it('l’aperçu n’écrit rien et ne prévient personne', async () => {
    const r = await PUT(requete(deplacer, 'apercu=1'), ctx);
    expect(await r.json()).toHaveProperty('apercu');
    expect(etat.ecritures).toEqual([]);
    expect(etat.integrations[0]).toMatchObject({ apercu: true });
    expect(etat.courrier).not.toHaveBeenCalled();
  });

  it('une colle passée ne se reprogramme pas, ni vers le passé', async () => {
    etat.colle = { ...colle, jour: '2026-10-20', debut: '2026-10-20 12:00:00' };
    expect((await PUT(requete({ ...deplacer, semaine: '2026-10-19' }), ctx)).status).toBe(409);
    etat.colle = { ...colle, lundi: '2026-10-19', jour: '2026-10-24', debut: '2026-10-24 12:00:00' };
    expect((await PUT(requete({ ...deplacer, semaine: '2026-10-19', jour: 5, debut: '09:00' }), ctx)).status).toBe(409);
    expect(etat.ecritures).toEqual([]);
  });

  it('une colle qui a servi ne se reprogramme pas', async () => {
    etat.servie = true;
    const r = await PUT(requete(deplacer), ctx);
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: 'colle_servie' });
  });

  it('non publié : rien ne part ; Rétablir retire la reprogrammation', async () => {
    etat.publie = false;
    const r = await DELETE(requete({}, 'creneauId=k1&semaine=2026-10-26'), ctx);
    expect(r.status).toBe(200);
    expect(etat.ecritures).toEqual(['retire']);
    expect(etat.courrier).not.toHaveBeenCalled();
  });
});
