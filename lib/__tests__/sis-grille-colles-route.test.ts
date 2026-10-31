import { describe, it, expect, vi, beforeEach } from 'vitest';

// La grille des colles : la direction l'écrit, le staff et le colleur la
// lisent. Hors rôle, la garde répond 404 et la route n'ajoute rien.

vi.mock('next/server', () => ({
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({
      status: init?.status ?? 200,
      json: async () => data
    })
  }
}));

vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/sis/trace', () => ({ tracer: async () => undefined }));
vi.mock('@/lib/sis/configuration', () => ({
  ConfigurationIncomplete: class extends Error {},
  lireLaConfiguration: async () => ({ fuseau: 'Africa/Casablanca' })
}));

const etat = {
  /** Les écrans et actions permis au compte, comme la garde les lit. */
  permis: {} as Record<string, 'lecture' | 'ecriture'>,
  appels: [] as string[],
  ecrits: [] as string[]
};

vi.mock('@/lib/sis/garde', () => ({
  exigerEcran: async (_r: unknown, ecran: string, action: string, minimum = 'lecture') => {
    etat.appels.push(`${ecran}:${action}:${minimum}`);
    const acces = etat.permis[`${ecran}:${action}`];

    if (!acces || (minimum === 'ecriture' && acces !== 'ecriture')) {
      return { ok: false, reponse: { status: 404, json: async () => ({ error: 'Introuvable' }) } };
    }

    return {
      ok: true,
      garde: {
        adresse: 'direction@mpstar.ma',
        session: { roles: ['superStaff'] },
        acces,
        ecrit: (e: string) => etat.permis[`${e}:ecrire`] === 'ecriture'
      }
    };
  }
}));

vi.mock('@/db/client', () => {
  const chaine: Record<string, unknown> = {};
  for (const m of ['select', 'from', 'where', 'orderBy']) chaine[m] = () => chaine;
  chaine.limit = () => Promise.resolve([{ id: 'mathematiques', nom: 'Mathématiques' }]);
  for (const m of ['insert', 'update', 'delete']) {
    chaine[m] = () => {
      etat.ecrits.push(m);
      return { values: async () => undefined, set: () => ({ where: async () => undefined }), where: async () => undefined };
    };
  }
  (chaine as { then: unknown }).then = (resoudre: (v: unknown[]) => void) => resoudre([]);
  chaine.transaction = async (f: (tx: unknown) => Promise<void>) => f(chaine);
  return { baseSis: () => chaine };
});

const { GET, PUT } = await import('@/app/api/sis/grille-colles/route');

const requete = (corps: unknown) => ({ json: async () => corps }) as unknown as Parameters<typeof PUT>[0];

describe('la grille des colles, route', () => {
  beforeEach(() => {
    etat.permis = {};
    etat.appels = [];
    etat.ecrits = [];
  });

  it('hors rôle : 404, en lecture comme en écriture', async () => {
    expect((await GET(requete({}))).status).toBe(404);
    expect((await PUT(requete({ matiereId: 'mathematiques', rubriques: [] }))).status).toBe(404);
    expect(etat.ecrits).toEqual([]);
  });

  it('un lecteur lit, n’écrit pas', async () => {
    etat.permis = { 'grille_colles:consulter': 'lecture' };

    const lu = await GET(requete({}));
    expect(lu.status).toBe(200);
    expect(await lu.json()).toMatchObject({ peutEcrire: false });

    const ecrit = await PUT(requete({ matiereId: 'mathematiques', rubriques: [{ libelle: 'Cours', maximum: '8' }] }));
    expect(ecrit.status).toBe(404);
    expect(etat.appels).toContain('grille_colles:ecrire:ecriture');
    expect(etat.ecrits).toEqual([]);
  });

  it('la direction écrit ; une grille invalide est refusée avant la base', async () => {
    etat.permis = { 'grille_colles:consulter': 'lecture', 'grille_colles:ecrire': 'ecriture' };

    const refus = await PUT(requete({ matiereId: 'mathematiques', rubriques: [{ libelle: 'Cours', maximum: '0' }] }));
    expect(refus.status).toBe(400);
    expect(etat.ecrits).toEqual([]);

    const ok = await PUT(requete({ matiereId: 'mathematiques', rubriques: [{ libelle: 'Cours', maximum: '8' }] }));
    expect(ok.status).toBe(200);
    // Sans `grilleId`, une grille nouvelle : la grille, puis sa rubrique.
    expect(etat.ecrits).toEqual(['insert', 'insert']);
  });

  it('une grille inconnue de la matière : refusée, rien d’écrit', async () => {
    etat.permis = { 'grille_colles:consulter': 'lecture', 'grille_colles:ecrire': 'ecriture' };
    const r = await PUT(requete({ matiereId: 'mathematiques', grilleId: 'ailleurs', rubriques: [{ libelle: 'Cours', maximum: '8' }] }));
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: 'grille_inconnue' });
    expect(etat.ecrits).toEqual([]);
  });

  it('une grille nouvelle sans rubrique : refusée', async () => {
    etat.permis = { 'grille_colles:consulter': 'lecture', 'grille_colles:ecrire': 'ecriture' };
    expect((await PUT(requete({ matiereId: 'mathematiques', rubriques: [] }))).status).toBe(400);
    expect(etat.ecrits).toEqual([]);
  });
});
