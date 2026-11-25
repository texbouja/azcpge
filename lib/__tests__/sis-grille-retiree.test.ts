import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * **La grille retirée, le nom unique** (0.22.19) : employée, une grille se
 * retire au lieu de s'effacer ; deux grilles d'une matière ne portent pas le
 * même nom ; le choix du colleur ne propose pas une retirée, une colle qui
 * l'a posée la garde.
 */
vi.mock('next/server', () => ({
  NextResponse: { json: (data: unknown, init?: { status?: number }) => ({ status: init?.status ?? 200, json: async () => data }) },
}));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/sis/trace', () => ({ tracer: async () => undefined }));
vi.mock('@/lib/sis/configuration', () => ({ ConfigurationIncomplete: class extends Error {}, lireLaConfiguration: async () => ({ fuseau: 'UTC' }) }));
vi.mock('@/lib/sis/garde', () => ({
  exigerEcran: async () => ({ ok: true, garde: { adresse: 'direction@mpstar.ma', session: { roles: ['superStaff'] }, ecrit: () => true } }),
}));

/** Les réponses des lectures, dans l'ordre où la route les fait ; les écritures, notées. */
const etat = { reponses: [] as unknown[][], ecrits: [] as Array<{ quoi: string; valeurs?: unknown }> };
vi.mock('@/db/client', () => {
  const lecture = () => {
    const c: Record<string, unknown> = {};
    for (const m of ['from', 'where', 'orderBy', 'innerJoin']) c[m] = () => c;
    c.limit = async () => etat.reponses.shift() ?? [];
    c.then = (ok: (v: unknown[]) => void) => ok(etat.reponses.shift() ?? []);
    return c;
  };
  const base: Record<string, unknown> = {
    select: lecture,
    selectDistinct: lecture,
    insert: () => ({ values: async (v: unknown) => void etat.ecrits.push({ quoi: 'insert', valeurs: v }) }),
    update: () => ({ set: (v: unknown) => ({ where: async () => void etat.ecrits.push({ quoi: 'update', valeurs: v }) }) }),
    delete: () => ({ where: async () => void etat.ecrits.push({ quoi: 'delete' }) }),
  };
  base.transaction = async (f: (tx: unknown) => Promise<unknown>) => f(base);
  return { baseSis: () => base };
});

const { PUT } = await import('@/app/api/sis/grille-colles/route');
const { memeNom } = await import('@/lib/sis/grille-colles');
const requete = (corps: unknown) => ({ json: async () => corps }) as unknown as Parameters<typeof PUT>[0];
const MATIERE = [{ id: 'maths', nom: 'Mathématiques' }];

describe('la grille retirée, le nom unique', () => {
  beforeEach(() => {
    etat.reponses = [];
    etat.ecrits = [];
  });

  it('le même nom : casse, accents et espaces mis à part', () => {
    expect(memeNom('Concours blanc', ' concours  BLANC ')).toBe(true);
    expect(memeNom('Obsolète', 'obsolete')).toBe(true);
    expect(memeNom('Note seule', 'Concours blanc')).toBe(false);
    expect(memeNom(null, null)).toBe(false);
  });

  it('une grille nouvelle au nom d’une autre : refusée, rien n’est écrit', async () => {
    etat.reponses = [MATIERE, [{ id: 'g1', nom: 'Concours blanc', parDefaut: true }]];
    const r = await PUT(requete({ matiereId: 'maths', nom: 'concours Blanc', rubriques: [{ libelle: 'Note', maximum: '20' }] }));
    expect(r.status).toBe(409);
    expect(await r.json()).toMatchObject({ error: 'nom_pris', champs: ['nom'] });
    expect(etat.ecrits).toEqual([]);
  });

  it('renommer une grille de son propre nom passe', async () => {
    etat.reponses = [MATIERE, [{ id: 'g1', nom: 'Concours blanc', parDefaut: true }], [{ id: 'r1', grilleId: 'g1', libelle: 'Note', maximum: '20' }], [], []];
    const r = await PUT(requete({ matiereId: 'maths', grilleId: 'g1', nom: 'Concours blanc', rubriques: [{ id: 'r1', libelle: 'Note', maximum: '20' }] }));
    expect(r.status).toBe(200);
  });

  it('employée, retirer la retire sans rien effacer', async () => {
    // matière ; grilles de la matière ; rubriques ; employée (choisie par une colle) ; notée ; la suivante par défaut.
    etat.reponses = [MATIERE, [{ id: 'g1', nom: 'Obsolète', parDefaut: false }], [{ id: 'r1', grilleId: 'g1', libelle: 'Note', maximum: '20' }], [{ id: 'g1' }], []];
    const r = await PUT(requete({ matiereId: 'maths', grilleId: 'g1', rubriques: [] }));
    expect(r.status).toBe(200);
    expect(etat.ecrits.map((e) => e.quoi)).toEqual(['update']);
    expect(etat.ecrits[0].valeurs).toMatchObject({ parDefaut: false, retireeLe: expect.any(Date) });
  });

  it('libre, retirer l’efface', async () => {
    etat.reponses = [MATIERE, [{ id: 'g2', nom: 'Concours blanc', parDefaut: false }], [], [], []];
    const r = await PUT(requete({ matiereId: 'maths', grilleId: 'g2', rubriques: [] }));
    expect(r.status).toBe(200);
    expect(etat.ecrits.map((e) => e.quoi)).toEqual(['delete', 'delete']);
  });
});

describe('le choix du colleur', () => {
  it('ne propose pas une retirée ; une colle qui l’a posée la garde', async () => {
    const { laGrilleDeLaColle } = await import('@/lib/sis/grilles-de-colle');
    const grilles = [
      { id: 'g1', nom: 'Grille du centre', parDefaut: true, retireeLe: null },
      { id: 'g0', nom: 'Obsolète', parDefaut: false, retireeLe: new Date() },
    ];
    const colle = { creneauId: 'k', semaine: '2026-09-14', matiereId: 'maths', annee: '2026-2027' };
    etat.reponses = [grilles, [], [{ grilleId: 'g0' }]];
    const posee = await laGrilleDeLaColle(await import('@/db/client').then((m) => m.baseSis() as never), colle);
    expect(posee.grille?.id).toBe('g0');
    expect(posee.grilles.map((g) => g.id)).toEqual(['g1', 'g0']);
    etat.reponses = [grilles, [], [], []];
    const libre = await laGrilleDeLaColle(await import('@/db/client').then((m) => m.baseSis() as never), colle);
    expect(libre.grilles.map((g) => g.id)).toEqual(['g1']);
    expect(libre.grille?.id).toBe('g1');
  });
});
