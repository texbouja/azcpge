import { describe, it, expect, vi, beforeEach } from 'vitest';

// La portée de la feuille d'appel.
//
// C'est le garde qui porte le plus : la feuille est une **liste nominative
// d'élèves**, et l'écrire déclare des absences. Sans lui, un professeur
// lisait la classe d'à côté — et pouvait y noter qui il voulait absent.
//
// Le piège évité ici mérite d'être nommé : un professeur a `appel: ecriture`.
// Déduire « il voit tout » de « il écrit cet écran » lui aurait ouvert les
// neuf classes. Ce qui compte est `tientLeTemps`, c'est-à-dire le droit
// d'écrire les **grilles**, qu'il n'a pas.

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

const etat = {
  /** Ce que `garde.ecrit(ecran)` répond, écran par écran. */
  ecrit: {} as Record<string, boolean>,
  portee: {} as import('@/lib/sis/portee').Portee,
  /** La séance que la base rendra — celle dont on demande la feuille. */
  seance: { id: 's1', classeId: 'mpsi2', groupeId: null, annee: '2026-2027' }
};

vi.mock('@/lib/sis/garde', () => ({
  exigerEcran: async () => ({
    ok: true,
    garde: {
      adresse: 'un.prof@mpstar.ma',
      session: { roles: ['tutor'] },
      acces: 'ecriture',
      ecrit: (ecran: string) => etat.ecrit[ecran] ?? false
    }
  })
}));

vi.mock('@/lib/sis/portee', async () => {
  const vrai = await vi.importActual<typeof import('@/lib/sis/portee')>('@/lib/sis/portee');
  return { ...vrai, porteeDeLaPersonne: async () => etat.portee };
});

vi.mock('@/db/client', () => {
  const chaine: Record<string, unknown> = {};
  for (const methode of ['select', 'from', 'leftJoin', 'where', 'orderBy', 'groupBy']) {
    chaine[methode] = () => chaine;
  }
  // `limit(1)` sert à ramener la séance : c'est le seul appel dont le contenu
  // compte ici.
  chaine.limit = () => Promise.resolve([etat.seance]);
  (chaine as { then: unknown }).then = (resoudre: (v: unknown[]) => void) => resoudre([]);
  (chaine as { transaction: unknown }).transaction = async (f: (tx: unknown) => Promise<void>) => f(chaine);

  return { baseSis: () => chaine };
});

const { GET, PUT } = await import('@/app/api/sis/appel/[seanceId]/route');

const contexte = { params: Promise.resolve({ seanceId: 's1' }) };
const requete = { json: async () => ({ absents: [] }) } as unknown as Parameters<typeof GET>[0];

describe('la feuille d’appel se borne aux classes du professeur', () => {
  beforeEach(() => {
    // Un professeur : il écrit l'appel, il n'écrit pas les grilles.
    etat.ecrit = { appel: true, edt: false, agenda: false };
    etat.portee = {
      personneId: 'p1',
      toutes: false,
      enseigne: true,
      classes: [{ id: 'mpsi1', nom: 'MPSI1' }],
      liens: [{ classeId: 'mpsi1', nature: 'enseigne', depuis: '2026-09-01' }]
    };
    etat.seance = { id: 's1', classeId: 'mpsi2', groupeId: null, annee: '2026-2027' };
  });

  it('la feuille d’une classe qui n’est pas la sienne est introuvable', async () => {
    const r = await GET(requete, contexte);

    expect(r.status).toBe(404);
  });

  it('écrire cette feuille est tout aussi introuvable', async () => {
    // Le garde en lecture seule laisserait écrire : deux portes, deux verrous.
    const r = await PUT(requete, contexte);

    expect(r.status).toBe(404);
  });

  it('écrire l’appel ne donne pas le droit de tout voir', async () => {
    // Le piège : `appel: ecriture` appartient au professeur. Si la portée s'en
    // déduisait, les neuf classes s'ouvriraient à lui.
    expect(etat.ecrit.appel).toBe(true);
    expect((await GET(requete, contexte)).status).toBe(404);
  });

  /**
   * Les deux cas qui **passent** s'arrêtent à ce qu'on éprouve : le verdict
   * du garde. La base feinte ne va pas plus loin que la séance, et la suite
   * du traitement y échoue — ce qui compte est qu'elle ne rende plus
   * « introuvable ». Feindre une base entière pour lire un 200 éprouverait
   * la feinte, pas la route.
   */
  it('la feuille de sa classe n’est plus introuvable', async () => {
    etat.seance = { id: 's1', classeId: 'mpsi1', groupeId: null, annee: '2026-2027' };

    const r = await GET(requete, contexte);

    expect(r.status).not.toBe(404);
  });

  it('qui tient le temps ouvre toutes les feuilles', async () => {
    etat.ecrit = { appel: true, edt: true, agenda: true };
    etat.portee = { personneId: 'p9', toutes: true, enseigne: false, classes: [], liens: [] };

    const r = await GET(requete, contexte);

    expect(r.status).not.toBe(404);
  });
});
