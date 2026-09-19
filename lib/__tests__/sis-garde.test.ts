import { describe, it, expect, vi, beforeEach } from 'vitest';

// Le garde des routes du SIS. Ce fichier tient deux promesses qui ne se
// rattrapent pas si on les oublie : hors de portée rend **404 et non 403**,
// et l'**action** compte autant que l'écran.

vi.mock('next/server', () => ({
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({
      status: init?.status ?? 200,
      json: async () => data,
    }),
  },
}));

vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const etat = {
  creds: { username: 'Sisadmin@Mpstar.ma', serverUrl: 'https://mail.test', authHeader: 'Basic x' } as unknown,
  session: { ok: true, roles: ['superStaff'], ecrans: {} as Record<string, Record<string, string>> },
};

vi.mock('@/lib/stalwart/credentials', () => ({
  getStalwartCredentials: async () => etat.creds,
}));

vi.mock('@/lib/sis/session', () => ({
  sessionSis: async () => etat.session,
}));

const { exigerEcran } = await import('@/lib/sis/garde');
const requete = {} as Parameters<typeof exigerEcran>[0];

describe('garde des routes du SIS', () => {
  beforeEach(() => {
    etat.creds = { username: 'Sisadmin@Mpstar.ma', serverUrl: 'https://mail.test', authHeader: 'Basic x' };
    etat.session = { ok: true, roles: ['superStaff'], ecrans: {} };
  });

  it('rend 401 quand il n’y a pas de session', async () => {
    etat.creds = null;

    const v = await exigerEcran(requete, 'inscriptions', 'consulter');

    // Le seul cas où l'on dit ce qui manque : la réponse attendue est
    // « reconnecte-toi », pas « cherche ailleurs ».
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.reponse.status).toBe(401);
  });

  it('rend 404, et non 403, pour un écran hors de portée', async () => {
    etat.session = { ok: true, roles: ['eleve'], ecrans: { fiche: { consulter: 'lecture' } } };

    const v = await exigerEcran(requete, 'inscriptions', 'consulter');

    // Un 403 confirmerait que l'écran existe. Un 404 ne dit rien.
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.reponse.status).toBe(404);
  });

  it('refuse une action d’écriture à qui n’a que la lecture', async () => {
    etat.session = {
      ok: true,
      roles: ['staff'],
      ecrans: { inscriptions: { consulter: 'lecture' } },
    };

    const lire = await exigerEcran(requete, 'inscriptions', 'consulter');
    const ecrire = await exigerEcran(requete, 'inscriptions', 'ecrire', 'ecriture');

    // C'est tout l'intérêt d'avoir gardé l'action : demander l'écran seul
    // laisserait un lecteur écrire.
    expect(lire.ok).toBe(true);
    expect(ecrire.ok).toBe(false);
    if (!ecrire.ok) expect(ecrire.reponse.status).toBe(404);
  });

  it('laisse passer, et normalise l’adresse du demandeur', async () => {
    etat.session = {
      ok: true,
      roles: ['superStaff'],
      ecrans: { inscriptions: { consulter: 'lecture', ecrire: 'ecriture' } },
    };

    const v = await exigerEcran(requete, 'inscriptions', 'ecrire', 'ecriture');

    expect(v.ok).toBe(true);
    if (v.ok) {
      // L'adresse est la clé de liaison partout : elle ne peut pas dépendre de
      // la casse qu'un annuaire a bien voulu rendre.
      expect(v.garde.adresse).toBe('sisadmin@mpstar.ma');
      expect(v.garde.acces).toBe('ecriture');
    }
  });

  it('distingue Stalwart injoignable de la base injoignable', async () => {
    etat.session = { ok: false, cause: 'stalwart' } as never;
    const a = await exigerEcran(requete, 'inscriptions', 'consulter');
    if (!a.ok) expect(a.reponse.status).toBe(502);

    etat.session = { ok: false, cause: 'base' } as never;
    const b = await exigerEcran(requete, 'inscriptions', 'consulter');
    if (!b.ok) expect(b.reponse.status).toBe(503);
  });
});
