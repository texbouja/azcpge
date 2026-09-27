import { describe, it, expect, vi, beforeEach } from 'vitest';

// Les cohortes officielles : le garde d'abord, la lecture ensuite ; un élève
// déjà dans la série se refuse par son nom.

vi.mock('next/server', () => ({
  NextResponse: { json: (data: unknown, init?: { status?: number }) => ({ status: init?.status ?? 200, json: async () => data }) }
}));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/sis/trace', () => ({ tracer: async () => undefined }));
vi.mock('@/db/client', () => ({ baseSis: () => ({}) }));
vi.mock('@/lib/sis/configuration', () => ({ ConfigurationIncomplete: class {}, lireLaConfiguration: async () => ({ fuseau: 'x' }) }));
vi.mock('@/lib/sis/horloge', () => ({ anneeScolaire: () => '2026-2027', jourDuCentre: () => '2026-09-27' }));

const etat = { garde: true, ecriture: { ok: true, id: 'k1' } as Record<string, unknown>, ecrites: 0 };

vi.mock('@/lib/sis/garde', () => ({
  exigerEcran: async () =>
    etat.garde
      ? { ok: true, garde: { adresse: 'direction@mpstar.ma', session: { roles: ['superStaff'] }, ecrit: () => true } }
      : { ok: false, reponse: { status: 404 } }
}));
vi.mock('@/lib/sis/cohortes-en-base', async () => {
  const vrai = await vi.importActual<typeof import('@/lib/sis/cohortes-en-base')>('@/lib/sis/cohortes-en-base');
  return {
    connusDe: vrai.connusDe,
    estUnDoublon: vrai.estUnDoublon,
    cohortesDeLAnnee: async () => [],
    contexteDesCohortes: async () => ({
      natures: [{ id: 'colle', evaluee: true, droitMembres: 'lire', droitAnimateurs: 'editer' }],
      series: [{ id: 's1', nature: 'colle', libelle: 'Colles — MP1' }],
      classes: [{ id: 'mp1', nom: 'MP1' }],
      eleves: [{ id: 'e1', nom: 'A B', classeIds: ['mp1'] }],
      enseignants: [{ id: 'p1', nom: 'C D' }],
      matieres: [{ id: 'mathematiques', nom: 'Maths' }]
    }),
    ecrireLaCohorte: async () => {
      etat.ecrites++;
      return etat.ecriture;
    }
  };
});

const { GET, POST } = await import('@/app/api/sis/cohortes/route');
const requete = (corps: unknown) => ({ json: async () => corps }) as unknown as Parameters<typeof POST>[0];
const corps = { nature: 'colle', serieId: 's1', nom: 'G1', debutLe: '2026-09-07', finLe: '2027-04-03', classeIds: ['mp1'], membres: ['e1'], animateurs: ['p1'], droitMembres: 'lire', droitAnimateurs: 'editer' };

describe('les cohortes officielles', () => {
  beforeEach(() => {
    etat.garde = true;
    etat.ecriture = { ok: true, id: 'k1' };
    etat.ecrites = 0;
  });

  it('hors du rôle, 404 — lire comme écrire', async () => {
    etat.garde = false;
    expect((await GET(requete({}))).status).toBe(404);
    expect((await POST(requete(corps))).status).toBe(404);
    expect(etat.ecrites).toBe(0);
  });

  it('une saisie fautive, 400 et rien d’écrit', async () => {
    const r = await POST(requete({ ...corps, membres: ['e9'] }));
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: 'eleve_hors_classes', champs: ['membres'] });
    expect(etat.ecrites).toBe(0);
  });

  it('un élève déjà dans la série, 409 par son nom', async () => {
    etat.ecriture = { ok: false, error: 'deja_dans_la_serie', noms: ['A B'] };
    const r = await POST(requete(corps));
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ ok: false, error: 'deja_dans_la_serie', noms: ['A B'] });
  });

  it('pose, et rend l’identifiant', async () => {
    expect(await (await POST(requete(corps))).json()).toEqual({ id: 'k1' });
  });
});
