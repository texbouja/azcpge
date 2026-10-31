import { describe, it, expect, vi, beforeEach } from 'vitest';

// Lever une absence (0.03.4) : l'élève redevient présent, la trace le dit ;
// hors de portée, l'absence est introuvable.

vi.mock('next/server', () => ({
  NextResponse: { json: (data: unknown, init?: { status?: number }) => ({ status: init?.status ?? 200, json: async () => data }) }
}));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/sis/garde', () => ({
  exigerEcran: async () => ({ ok: true, garde: { adresse: 'scolarite@mpstar.ma', session: { roles: ['staff'] } } })
}));
vi.mock('@/lib/sis/configuration', () => ({ ConfigurationIncomplete: class {}, lireLaConfiguration: async () => ({ fuseau: 'x', delaiJustificationHeures: 48 }) }));

const etat = { absence: null as Record<string, unknown> | null, dansLaPortee: true, efface: false, traces: [] as string[], repose: null as Record<string, unknown> | null, deja: false, lectures: 0 };

vi.mock('@/lib/sis/portee', () => ({
  porteeDeLaPersonne: async () => ({}),
  tientLeTemps: () => true,
  dansLaPortee: () => etat.dansLaPortee
}));
vi.mock('@/lib/sis/trace', () => ({ tracer: async (t: { detail: string }) => etat.traces.push(t.detail) }));
vi.mock('@/db/client', () => {
  const chaine: Record<string, unknown> = {};
  for (const m of ['select', 'from', 'innerJoin', 'leftJoin', 'where']) chaine[m] = () => chaine;
  // La première lecture : l'absence, ou la séance ; la seconde (le rétablissement) : une ligne déjà là.
  chaine.limit = async () => (etat.lectures++ === 0 ? (etat.absence ? [etat.absence] : []) : etat.deja ? [{ id: 'autre' }] : []);
  // La ligne effacée revient entière : *Annuler* la repose (0.96).
  chaine.delete = () => ({ where: () => ({ returning: async () => ((etat.efface = true), [{ id: 'p1', presence: 'absent', motif: 'malade' }]) }) });
  chaine.insert = () => ({ values: async (v: Record<string, unknown>) => void (etat.repose = v) });
  return { baseSis: () => chaine };
});

const { DELETE } = await import('@/app/api/sis/absences/[id]/route');
const { POST: RETABLIR } = await import('@/app/api/sis/absences/retablir/route');
const ctx = { params: Promise.resolve({ id: 'p1' }) };
const requete = {} as Parameters<typeof DELETE>[0];

describe('lever une absence', () => {
  beforeEach(() => {
    etat.absence = { classeId: 'c1', classe: 'MP1', debut: '2026-10-20 08:00:00', matiere: 'Maths', nom: 'ALAMI', prenom: 'Aya' };
    etat.dansLaPortee = true;
    etat.efface = false;
    etat.traces = [];
    etat.repose = null;
    etat.deja = false;
    etat.lectures = 0;
  });

  it('la ligne d’absence s’efface — la table ne porte que les absences —, la trace dit qui et quoi', async () => {
    const r = await DELETE(requete, ctx);
    expect(r.status).toBe(200);
    expect(etat.efface).toBe(true);
    expect(await r.json()).toEqual({ levee: true, absence: { id: 'p1', presence: 'absent', motif: 'malade' } });
    expect(etat.traces[0]).toContain('levée');
    expect(etat.traces[0]).toContain('MP1');
  });

  it('hors de portée ou inconnue : introuvable, rien ne s’écrit', async () => {
    etat.dansLaPortee = false;
    expect((await DELETE(requete, ctx)).status).toBe(404);
    etat.absence = null;
    expect((await DELETE(requete, ctx)).status).toBe(404);
    expect(etat.efface).toBe(false);
  });

  describe('défaire la levée (0.96)', () => {
    const corps = { id: 'p1', seanceId: 's1', personneId: 'e1', presence: 'absent', constateeLe: '2026-10-20T08:05:00.000Z', etat: 'justifiee', motif: 'malade', dateJustificatif: '2026-10-20' };
    const requeteDe = (c: unknown) => ({ json: async () => c }) as unknown as Parameters<typeof RETABLIR>[0];

    it('la ligne revient telle qu’elle était, motif et justificatif compris', async () => {
      etat.absence = { classeId: 'c1' };
      const r = await RETABLIR(requeteDe(corps));
      expect(r.status).toBe(200);
      expect(etat.repose).toMatchObject({ id: 'p1', seanceId: 's1', personneId: 'e1', presence: 'absent', etat: 'justifiee', motif: 'malade', dateJustificatif: '2026-10-20' });
    });

    it('l’élève repointé entre-temps : l’appel l’emporte, rien ne s’écrase', async () => {
      etat.absence = { classeId: 'c1' };
      etat.deja = true;
      expect((await RETABLIR(requeteDe(corps))).status).toBe(409);
      expect(etat.repose).toBeNull();
    });

    it('hors de portée : introuvable ; une saisie incomplète : refusée ; rien ne s’écrit', async () => {
      etat.absence = { classeId: 'c1' };
      etat.dansLaPortee = false;
      expect((await RETABLIR(requeteDe(corps))).status).toBe(404);
      etat.dansLaPortee = true;
      expect((await RETABLIR(requeteDe({ ...corps, presence: 'present' }))).status).toBe(400);
      expect(etat.repose).toBeNull();
    });
  });
});
