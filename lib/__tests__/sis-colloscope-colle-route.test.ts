import { describe, it, expect, vi, beforeEach } from 'vitest';

// Ajouter une colle seule : le garde d'abord, le colloscope ensuite ; la
// colle rejoint la ligne qui commence par son groupe, ou en ouvre une.

vi.mock('next/server', () => ({
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({ status: init?.status ?? 200, json: async () => data })
  }
}));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/sis/trace', () => ({ tracer: async () => undefined }));
vi.mock('@/lib/sis/configuration', () => ({
  ConfigurationIncomplete: class extends Error {},
  lireLaConfiguration: async () => ({ fuseau: 'Africa/Casablanca' })
}));

const creneau = { id: 'c', position: 1, matiereId: 'mathematiques', matiere: 'Maths', colleurId: null, colleur: null, jour: 1, debut: '12:00', salle: null };
const etat = {
  garde: true,
  adresse: 'staff@mpstar.ma',
  mondes: [] as boolean[],
  colloscopes: [] as Array<Record<string, unknown>>,
  ecrites: [] as unknown[]
};

vi.mock('@/lib/sis/garde', () => ({
  exigerEcran: async () =>
    etat.garde
      ? { ok: true, garde: { adresse: etat.adresse, session: { roles: ['staff'] } } }
      : { ok: false, reponse: { status: 404 } }
}));
vi.mock('@/lib/sis/colloscope-en-base', () => ({
  colloscopesDeLAnnee: async (_b: unknown, _a: string, _n: string, demonstration: boolean) => {
    etat.mondes.push(demonstration);
    return etat.colloscopes;
  },
  colleursDesMatieres: async () => [{ id: 'p1', nom: 'DUPONT Jean', matieres: ['mathematiques'] }],
  matieresDeColle: async () => [
    { id: 'mathematiques', nom: 'Maths' },
    { id: 'francais', nom: 'Français' }
  ],
  ajouterLaColle: async (_tx: unknown, colloscope: unknown, ligneId: string | null, rotation: string[], colle: unknown) => {
    etat.ecrites.push({ colloscope, ligneId, rotation, colle });
    return { ligneId: ligneId ?? 'neuve', creneauId: 'k' };
  }
}));
vi.mock('@/db/client', () => {
  const chaine: Record<string, unknown> = {};
  chaine.transaction = async (f: (tx: unknown) => Promise<unknown>) => f({});
  return { baseSis: () => chaine };
});

const { POST } = await import('@/app/api/sis/colloscope/[classeId]/colles/route');
const requete = (corps: unknown) =>
  ({ json: async () => corps, nextUrl: { searchParams: new URLSearchParams('nature=colle') } }) as unknown as Parameters<typeof POST>[0];
const ctx = { params: Promise.resolve({ classeId: 'mp2' }) };

describe('ajouter une colle au colloscope', () => {
  beforeEach(() => {
    etat.garde = true;
    etat.adresse = 'staff@mpstar.ma';
    etat.mondes = [];
    etat.ecrites = [];
    etat.colloscopes = [
      {
        classeId: 'mp2',
        colonnes: 3,
        groupes: ['G1', 'G2', 'G3'],
        lignes: [
          { id: 'l1', rang: 1, rotation: ['G1', 'G2', 'G3'], creneaux: [creneau] },
          { id: 'l2', rang: 2, rotation: ['G2', 'G3', 'G1'], creneaux: [creneau, creneau, creneau, creneau] }
        ]
      }
    ];
  });

  it('hors du rôle, 404 et rien d’écrit', async () => {
    etat.garde = false;
    expect((await POST(requete({ groupe: 'G1', matiereId: 'mathematiques' }), ctx)).status).toBe(404);
    expect(etat.ecrites).toEqual([]);
  });

  it('une classe sans colloscope, 404', async () => {
    etat.colloscopes = [];
    expect((await POST(requete({ groupe: 'G1', matiereId: 'mathematiques' }), ctx)).status).toBe(404);
  });

  it('rejoint la ligne qui commence par le groupe', async () => {
    const r = await POST(requete({ groupe: 'g1', matiereId: 'mathematiques', colleurId: 'p1', jour: 2, debut: '13:00', salle: 'B1' }), ctx);
    expect(r.status).toBe(200);
    expect(etat.ecrites).toEqual([
      {
        colloscope: { classeId: 'mp2', annee: expect.any(String), nature: 'colle' },
        ligneId: 'l1',
        rotation: ['G1', 'G2', 'G3'],
        colle: { groupe: 'G1', creneau: { matiereId: 'mathematiques', colleurId: 'p1', jour: 2, debut: '13:00', salle: 'B1' } }
      }
    ]);
  });

  it('ouvre une ligne quand aucune ne commence par le groupe', async () => {
    const r = await POST(requete({ groupe: 'G3', matiereId: 'francais' }), ctx);
    expect(await r.json()).toMatchObject({ ligneNeuve: true, rotation: ['G3', 'G1', 'G2'] });
    expect(etat.ecrites).toMatchObject([{ ligneId: null, rotation: ['G3', 'G1', 'G2'] }]);
  });

  it('une ligne pleine se refuse', async () => {
    const r = await POST(requete({ groupe: 'G2', matiereId: 'mathematiques' }), ctx);
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: 'ligne_pleine', champs: ['groupe'] });
    expect(etat.ecrites).toEqual([]);
  });

  it('un groupe que la classe ne porte pas, 400', async () => {
    const r = await POST(requete({ groupe: 'G7', matiereId: 'mathematiques' }), ctx);
    expect(await r.json()).toEqual({ error: 'groupe_colle_inconnu', champs: ['groupe'] });
    expect(etat.ecrites).toEqual([]);
  });

  it('chacun son monde : le compte de démonstration ne lit que la démonstration', async () => {
    await POST(requete({ groupe: 'G1', matiereId: 'mathematiques' }), ctx);
    etat.adresse = 'demo.scolarite@mpstar.ma';
    await POST(requete({ groupe: 'G1', matiereId: 'mathematiques' }), ctx);
    expect(etat.mondes).toEqual([false, true]);
  });
});
