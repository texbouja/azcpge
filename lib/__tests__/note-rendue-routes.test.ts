import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * **La note rendue, rejouée route par route** (0.04.4, lot 4).
 *
 * Une base de substitution, à la façon de drizzle : chaque lecture rend la
 * réponse suivante de la file, chaque écriture se note. On rejoue ce que la
 * scolarité ferait d'une épreuve rendue, et ce que l'élève en lirait.
 */
vi.mock('next/server', () => ({
  NextResponse: { json: (data: unknown, init?: { status?: number }) => ({ status: init?.status ?? 200, json: async () => data }) }
}));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const etat = { role: 'staff' };
const ECRANS: Record<string, Record<string, Record<string, string>>> = {
  staff: { notes: { consulter: 'lecture', saisir: 'ecriture' } },
  eleve: { notes: { consulter: 'lecture' } },
  tutor: { notes: { consulter: 'lecture', rectifier: 'ecriture' } }
};
vi.mock('@/lib/stalwart/credentials', () => ({
  getStalwartCredentials: async () => ({ username: `${etat.role}@mpstar.ma`, serverUrl: 'https://mail.test', authHeader: 'Basic x' })
}));
vi.mock('@/lib/sis/session', () => ({ sessionSis: async () => ({ ok: true, roles: [etat.role], ecrans: ECRANS[etat.role] }) }));
vi.mock('@/lib/identite/en-assistance', () => ({ assistance: async () => null, estUneEcriture: (m: string) => m !== 'GET' }));
vi.mock('@/lib/sis/trace', () => ({ tracer: async () => {} }));
// Aucun dispensé ici (0.04.12) : la file des lectures reste celle des routes.
vi.mock('@/lib/sis/dispenses', () => ({ sansLesDispenses: async (_b: unknown, _a: string, _m: string | null, e: unknown[]) => e }));
vi.mock('@/lib/sis/portee', () => ({ porteeDeLaPersonne: async () => ({ toutes: true }), tientLeTemps: () => false, etendueSurLesNotes: () => 'classe' }));
vi.mock('@/lib/sis/liens', () => ({ liensDeLEcran: async () => ({}) }));
vi.mock('@/lib/sis/devoir-en-base', () => ({
  classesDeLaPeriode: async () => ['c1'],
  correcteursPossibles: async () => [],
  jugerLeDevoir: async () => {}
}));
const courrier = vi.fn();
vi.mock('@/lib/sis/courrier', () => ({ expedierCourrier: (...a: unknown[]) => courrier(...a) }));
vi.mock('@/lib/identite/mode', () => ({ urlDuSocle: () => 'https://socle' }));

// ----- la base de substitution ------------------------------------------------
const file: unknown[][] = [];
const ecrits: Array<{ op: string; valeurs: unknown }> = [];
function chaine(op: string) {
  const e = { op, valeurs: undefined as unknown };
  const p: unknown = new Proxy(function () {}, {
    get(_c, k) {
      if (k === 'then') {
        return (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => {
          if (op === 'select') return Promise.resolve(file.shift() ?? []).then(ok, ko);
          ecrits.push(e);
          return Promise.resolve(op === 'update' ? [{ renduLe: new Date() }] : undefined).then(ok, ko);
        };
      }
      if (k === 'values' || k === 'set') {
        return (v: unknown) => {
          e.valeurs = v;
          return p;
        };
      }
      return () => p;
    }
  });
  return p;
}
const base = {
  select: () => chaine('select'),
  selectDistinct: () => chaine('select'),
  insert: () => chaine('insert'),
  update: () => chaine('update'),
  delete: () => chaine('delete'),
  transaction: async (f: (tx: unknown) => Promise<unknown>) => f(base)
};
vi.mock('@/db/client', () => ({ baseSis: () => base, clientSis: () => base }));

const requete = (method: string, corps: Record<string, unknown> = {}) =>
  ({ method, json: async () => corps, headers: new Headers(), nextUrl: { pathname: '/', searchParams: new URLSearchParams() } }) as never;
const params = { params: Promise.resolve({ id: 'd1' }) };

const epreuve = (renduLe: Date | null) => ({
  id: 'd1', periodeId: 'p1', libelle: 'DS 1 — Mathématiques', jour: '2026-10-10', annee: '2026-2027', matiere: 'Mathématiques',
  matiereCourt: 'Maths', matiereId: 'm1', bareme: '20', coefficient: '1', noteMin20: '4', noteMax20: '18', source: null, renduLe
});
/** La case d'un élève : l'épreuve, puis l'inscription, qui saisit, et la copie d'avant. */
const laCase = (renduLe: Date | null) => file.push([epreuve(renduLe)], [{ id: 'i1' }], [{ id: 'scol' }], [{ valeur: '12.00', absent: false, correcteurId: null }]);

const notesRoute = () => import('@/app/api/sis/devoirs/[id]/notes/route');
const renduRoute = () => import('@/app/api/sis/devoirs/[id]/rendu/route');

beforeEach(() => {
  etat.role = 'staff';
  file.length = 0;
  ecrits.length = 0;
  courrier.mockClear();
});

describe('une note rendue ne change pas sans motif', () => {
  it('sans motif : refusée, et rien ne s’écrit', async () => {
    laCase(new Date());
    const r = await (await notesRoute()).PUT(requete('PUT', { personneId: 'e1', valeur: '14' }), params);
    expect(r.status).toBe(400);
    expect(await r.json()).toMatchObject({ error: 'motif_requis' });
    expect(ecrits).toHaveLength(0);
  });

  it('avec motif : la note, la correction, et le courrier à l’élève', async () => {
    laCase(new Date());
    file.push([{ email: 'e1@mpstar.ma' }]);
    const r = await (await notesRoute()).PUT(requete('PUT', { personneId: 'e1', valeur: '14', motif: 'Erreur de report.' }), params);
    expect(r.status).toBe(200);
    const correction = ecrits.find((e) => Array.isArray(e.valeurs) && (e.valeurs as Array<{ motif?: string }>)[0]?.motif);
    expect(correction?.valeurs).toMatchObject([{ personneId: 'e1', avantValeur: '12.00', apresValeur: '14', motif: 'Erreur de report.' }]);
    expect(courrier).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ destinataire: 'e1@mpstar.ma', corps: expect.stringContaining('Erreur de report.') }));
  });

  it('une copie rendue ne redevient pas « pas encore corrigée »', async () => {
    laCase(new Date());
    const r = await (await notesRoute()).PUT(requete('PUT', { personneId: 'e1', valeur: '' }), params);
    expect(r.status).toBe(409);
    expect(await r.json()).toMatchObject({ error: 'copie_rendue' });
  });

  it('avant le rendu, la saisie reste libre', async () => {
    laCase(null);
    const r = await (await notesRoute()).PUT(requete('PUT', { personneId: 'e1', valeur: '14' }), params);
    expect(r.status).toBe(200);
    expect(courrier).not.toHaveBeenCalled();
  });
});

describe('rendre', () => {
  it('toutes les copies d’abord', async () => {
    file.push([epreuve(null)], [{ personneId: 'e1' }, { personneId: 'e2' }], [{ saisies: 1 }]);
    const r = await (await renduRoute()).POST(requete('POST'), params);
    expect(r.status).toBe(409);
    expect(await r.json()).toMatchObject({ error: 'copies_manquantes', saisies: 1, attendues: 2 });
  });

  it('une fois, et pas deux', async () => {
    file.push([epreuve(new Date())]);
    const r = await (await renduRoute()).POST(requete('POST'), params);
    expect(r.status).toBe(409);
    expect(await r.json()).toMatchObject({ error: 'deja_rendue' });
  });

  it('toutes les copies saisies : l’épreuve est rendue', async () => {
    file.push([epreuve(null)], [{ personneId: 'e1' }, { personneId: 'e2' }], [{ saisies: 2 }], [{ id: 'scol' }]);
    const r = await (await renduRoute()).POST(requete('POST'), params);
    expect(r.status).toBe(200);
    expect(ecrits.find((e) => e.op === 'update')?.valeurs).toMatchObject({ renduPar: 'scol' });
  });

  for (const role of ['eleve', 'tutor']) {
    it(`${role} : introuvable`, async () => {
      etat.role = role;
      const r = await (await renduRoute()).POST(requete('POST'), params);
      expect(r.status).toBe(404);
    });
  }
});

describe('ce que l’élève lit', () => {
  it('sa grille ne garde que les épreuves rendues, et sa moyenne avec', async () => {
    const { lesRendus } = await import('@/lib/sis/suivi');
    const g = lesRendus({
      classeId: 'c1',
      classe: 'MP',
      matiereId: 'm1',
      matiere: 'Maths',
      devoirs: [
        { id: 'rendu', libelle: 'DS 1', jour: '2026-10-01', trimestre: 1, coefficient: '1', sansEchelle: false, rendu: true },
        { id: 'a-rendre', libelle: 'DS 2', jour: '2026-10-08', trimestre: 1, coefficient: '1', sansEchelle: false, rendu: false }
      ],
      eleves: [{ personneId: 'e1', eleve: 'E', notes: { rendu: 12, 'a-rendre': 3 }, absents: ['a-rendre'] }]
    });
    expect(g.devoirs.map((d) => d.id)).toEqual(['rendu']);
    expect(g.eleves[0].notes).toEqual({ rendu: 12 });
    expect(g.eleves[0].absents).toEqual([]);
  });
});
