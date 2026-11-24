import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

/**
 * **Rouvrir une colle close** (0.22.18) : son colleur ou la direction la
 * rouvre ; reclose, une colle d'avant la mise en service n'attend ni l'appel
 * ni une fiche de chacun ; la direction ne publie pas au nom du colleur ;
 * une fiche vidée se retire.
 */
const etat = {
  colle: null as Record<string, unknown> | null,
  evaluations: [] as Array<{ eleveId: string; notes: Record<string, number> }>,
  supprimees: 0,
  tenue: false,
  publiee: false,
  traces: [] as string[],
};

vi.mock('@/lib/lms/planche-route', () => ({ laColleEvaluee: async () => etat.colle }));
vi.mock('@/lib/sis/trace', () => ({ tracer: async (t: { detail: string }) => void etat.traces.push(t.detail) }));
vi.mock('@/lib/sis/evenements', () => ({ noter: async () => void (etat.tenue = true) }));
vi.mock('@/lib/lms/groupes-en-base', () => ({ personneParAdresse: async () => 'p-directeur' }));
vi.mock('@/lib/lms/voie', () => ({ laVoie: async () => ({ voie: 'fin_de_semaine' }) }));
vi.mock('@/lib/lms/publication', () => ({ publier: async () => void (etat.publiee = true), completer: async () => null }));
vi.mock('@/lib/lms/evaluation', async (avant) => ({
  ...(await avant<typeof import('@/lib/lms/evaluation')>()),
  lesEvaluations: async () => etat.evaluations,
  absentsDeLaSeance: async () => new Set<string>(),
}));

const base = {
  delete: () => ({ where: async () => void etat.supprimees++ }),
  insert: () => ({ values: () => ({ onConflictDoNothing: async () => undefined }) }),
  select: () => ({ from: () => ({ where: () => ({ limit: async () => [] }) }) }),
};

const colle = (q: Partial<{ etat: string; appelFait: boolean; avant: boolean; direction: boolean }> = {}) => ({
  acteur: { base, adresse: 'direction@mpstar.ma' },
  garde: { session: { roles: ['superStaff'] } },
  etat: q.etat ?? 'close',
  parLaDirection: q.direction ?? false,
  avantLaMiseEnService: q.avant ?? false,
  grille: [{ id: 'r1', maximum: 20 }],
  colle: { appelFait: q.appelFait ?? true, seanceId: 's', eleves: [{ id: 'a' }, { id: 'b' }], matiere: 'Maths', classe: 'MP', debut: '2026-09-14 12:00' },
});

const requete = (chemin: string) => new NextRequest(`https://az.mpstar.ma${chemin}`, { method: 'POST', body: JSON.stringify({ creneauId: 'k', semaine: '2026-09-14' }) });

const { POST: rouvrir } = await import('@/app/api/lms/colles/evaluations/reouverture/route');
const { POST: clore } = await import('@/app/api/lms/colles/evaluations/cloture/route');

describe('rouvrir une colle', () => {
  beforeEach(() => {
    Object.assign(etat, { evaluations: [], supprimees: 0, tenue: false, publiee: false, traces: [] });
  });

  it('close : sa clôture se retire, tracée — par la direction, dite telle', async () => {
    etat.colle = colle({ direction: true });
    const r = (await rouvrir(requete('/api/lms/colles/evaluations/reouverture')))!;
    expect(r.status).toBe(200);
    expect(etat.supprimees).toBe(1);
    expect(etat.traces).toEqual(['rouverte par la direction']);
  });

  it('ouverte : rien à rouvrir', async () => {
    etat.colle = colle({ etat: 'ouverte' });
    const r = (await rouvrir(requete('/api/lms/colles/evaluations/reouverture')))!;
    expect(r.status).toBe(409);
    expect(etat.supprimees).toBe(0);
  });

  it('reclore après la mise en service : l’appel et chaque fiche restent exigés', async () => {
    etat.colle = colle({ etat: 'ouverte', appelFait: false });
    expect((await clore(requete('/api/lms/colles/evaluations/cloture')))!.status).toBe(409);
    etat.colle = colle({ etat: 'ouverte' });
    etat.evaluations = [{ eleveId: 'a', notes: { r1: 12 } }];
    const r = (await clore(requete('/api/lms/colles/evaluations/cloture')))!;
    expect(r.status).toBe(409);
    expect(await r.json()).toMatchObject({ error: 'evaluation_incomplete', eleveId: 'b' });
  });

  it('reclore avant la mise en service : sans appel, un élève sans fiche ne retient pas ; une fiche commencée, si', async () => {
    etat.colle = colle({ etat: 'ouverte', appelFait: false, avant: true });
    etat.evaluations = [{ eleveId: 'a', notes: { r1: 12 } }];
    expect((await clore(requete('/api/lms/colles/evaluations/cloture')))!.status).toBe(200);
    etat.evaluations = [{ eleveId: 'a', notes: { r1: 12 } }, { eleveId: 'b', notes: {} }];
    expect((await clore(requete('/api/lms/colles/evaluations/cloture')))!.status).toBe(409);
  });

  it('la direction reclôt sans publier au nom du colleur', async () => {
    etat.colle = colle({ etat: 'ouverte', direction: true });
    etat.evaluations = [{ eleveId: 'a', notes: { r1: 12 } }, { eleveId: 'b', notes: { r1: 9 } }];
    const r = (await clore(requete('/api/lms/colles/evaluations/cloture')))!;
    expect(await r.json()).toMatchObject({ ok: true, publie: false });
    expect(etat.publiee).toBe(false);
  });
});

describe('une fiche vidée', () => {
  it('se retire ; une fiche absente vide ne naît pas', async () => {
    const { ecrireLEvaluation } = await vi.importActual<typeof import('@/lib/lms/evaluation')>('@/lib/lms/evaluation');
    const faits: string[] = [];
    let presente = true;
    const tx = {
      select: () => ({ from: () => ({ where: () => ({ limit: async () => (presente ? [{ id: 'e1' }] : []) }) }) }),
      delete: () => ({ where: async () => void faits.push('retirée') }),
      insert: () => ({ values: async () => void faits.push('créée') }),
      update: () => ({ set: () => ({ where: async () => void faits.push('modifiée') }) }),
    };
    const b = { transaction: async (f: (t: typeof tx) => Promise<void>) => f(tx) } as never;
    await ecrireLEvaluation(b, 'k', '2026-09-14', { eleveId: 'a', observations: null, notes: {} }, 'colleur@mpstar.ma');
    expect(faits).toEqual(['retirée']);
    presente = false;
    faits.length = 0;
    await ecrireLEvaluation(b, 'k', '2026-09-14', { eleveId: 'a', observations: null, notes: {} }, 'colleur@mpstar.ma');
    expect(faits).toEqual([]);
  });
});
