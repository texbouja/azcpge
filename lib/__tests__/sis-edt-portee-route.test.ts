import { describe, it, expect, vi, beforeEach } from 'vitest';

// La portée de l'emploi du temps, éprouvée sur la route elle-même.
//
// Elle ne pouvait pas se vérifier en ligne : les seuls comptes dont nous
// avons le mot de passe tiennent le temps, et qui tient le temps voit tout.
// Un garde qu'on ne sait pas éprouver est un garde qu'on croit sur parole.
//
// Deux promesses, et elles ne se rattrapent pas si on les oublie :
//
// 1. une classe hors de la portée est **introuvable**, pas refusée — un 403
//    confirmerait que la classe existe ;
// 2. « ce qui me concerne » ne veut pas la même chose pour tous : les heures
//    qu'il tient pour un professeur, **toute** sa classe pour un élève.

vi.mock('next/server', () => ({
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({
      status: init?.status ?? 200,
      json: async () => data
    })
  }
}));

vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
// Aucune cohorte animée : la portée par classe, seule (0.14, lot 3).
vi.mock('@/lib/sis/cohortes-portee', () => ({ cohortesAnimees: async () => [] }));

const etat = {
  ecrit: false,
  portee: {} as import('@/lib/sis/portee').Portee
};

etat.portee = {
  personneId: 'p1',
  toutes: false,
  enseigne: false,
  classes: [{ id: 'mpsi1', nom: 'MPSI1' }],
  liens: [{ classeId: 'mpsi1', nature: 'etudie', depuis: null }]
};

vi.mock('@/lib/sis/garde', () => ({
  exigerEcran: async () => ({
    ok: true,
    garde: {
      adresse: 'qui.demande@mpstar.ma',
      session: { roles: ['eleve'] },
      acces: 'lecture',
      ecrit: () => etat.ecrit
    }
  })
}));

vi.mock('@/lib/sis/portee', async () => {
  const vrai = await vi.importActual<typeof import('@/lib/sis/portee')>('@/lib/sis/portee');
  return { ...vrai, porteeDeLaPersonne: async () => etat.portee };
});

/**
 * La base, réduite à ce que la route lui demande : une suite d'appels qui se
 * chaînent et rendent des lignes. On n'éprouve pas SQL ici — on éprouve que
 * la route refuse **avant** de demander quoi que ce soit.
 */
vi.mock('@/db/client', () => {
  const chaine: Record<string, unknown> = {};
  for (const methode of ['select', 'from', 'leftJoin', 'innerJoin', 'where', 'orderBy', 'limit']) {
    chaine[methode] = () => chaine;
  }
  // La requête finale est attendue : elle rend une liste vide, ce qui suffit
  // — ce qu'on éprouve est le verdict de la route, pas le SQL.
  (chaine as { then: unknown }).then = (resoudre: (v: unknown[]) => void) => resoudre([]);

  return { baseSis: () => chaine };
});

const { GET } = await import('@/app/api/sis/edt/route');

const requete = (params: Record<string, string>) =>
  ({ nextUrl: { searchParams: new URLSearchParams(params) } }) as unknown as Parameters<typeof GET>[0];

const FENETRE = { du: '2026-09-07', au: '2026-09-13' };

describe('la portée de l’emploi du temps', () => {
  beforeEach(() => {
    etat.ecrit = false;
    etat.portee = {
      personneId: 'p1',
      toutes: false,
      enseigne: false,
      classes: [{ id: 'mpsi1', nom: 'MPSI1' }],
      liens: [{ classeId: 'mpsi1', nature: 'etudie', depuis: null }]
    };
  });

  it('une classe hors de la portée est introuvable, pas refusée', async () => {
    const r = await GET(requete({ ...FENETRE, classe: 'mpsi2' }));

    expect(r.status).toBe(404);
    // Le corps ne dit rien de plus que le statut : un message qui nomme la
    // classe la confirmerait.
    expect(await r.json()).toEqual({ error: 'Introuvable' });
  });

  it('sa propre classe passe', async () => {
    const r = await GET(requete({ ...FENETRE, classe: 'mpsi1' }));

    expect(r.status).toBe(200);
  });

  it('qui tient le temps passe sur toutes les classes', async () => {
    etat.ecrit = true;
    etat.portee = { personneId: 'p9', toutes: true, enseigne: false, classes: [], liens: [] };

    const r = await GET(requete({ ...FENETRE, classe: 'mpsi2' }));

    expect(r.status).toBe(200);
  });

  it('les classes de la portée voyagent avec la grille', async () => {
    // L'écran les demandait à l'annuaire, que ni un professeur ni un élève
    // n'a le droit de lire : leur menu restait vide, et la grille avec lui.
    const r = await GET(requete(FENETRE));
    const corps = (await r.json()) as { classes?: Array<{ nom: string }>; porteeUnique?: boolean };

    expect(corps.classes).toEqual([{ id: 'mpsi1', nom: 'MPSI1' }]);
    expect(corps.porteeUnique).toBe(true);
  });

  it('plusieurs classes ne font pas une portée unique — le menu a de quoi servir', async () => {
    etat.portee = {
      personneId: 'p2',
      toutes: false,
      enseigne: true,
      classes: [
        { id: 'mp1', nom: 'MP1' },
        { id: 'mp2', nom: 'MP2' }
      ],
      liens: [
        { classeId: 'mp1', nature: 'enseigne', depuis: '2026-09-01' },
        { classeId: 'mp2', nature: 'enseigne', depuis: '2026-09-01' }
      ]
    };

    const r = await GET(requete(FENETRE));
    const corps = (await r.json()) as { porteeUnique?: boolean };

    expect(corps.porteeUnique).toBe(false);
  });

  it('sans fiche, « mes séances » le dit au lieu de rendre une grille vide', async () => {
    etat.ecrit = true;
    etat.portee = { personneId: null, toutes: true, enseigne: false, classes: [], liens: [] };

    const r = await GET(requete({ ...FENETRE, prof: 'moi' }));
    const corps = (await r.json()) as { aUneFiche?: boolean };

    expect(corps.aUneFiche).toBe(false);
  });
});
