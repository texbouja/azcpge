import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * **Les épreuves d'attaque du module SIS (T4.6).**
 *
 * Elles reprennent l'esprit de `packages/acces/src/attaque.test.ts` de cpgesis :
 * on ne vérifie pas que le permis passe — les autres fichiers s'en chargent —
 * on vérifie que **l'interdit ne passe pas**, et qu'il ne passe pas en disant
 * pourquoi. Un écran caché n'est pas une sécurité ; ces épreuves interrogent
 * les routes directement, comme le ferait quelqu'un qui a ouvert les outils de
 * développement.
 */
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
  creds: { username: 'eleve@mpstar.ma', serverUrl: 'https://mail.test', authHeader: 'Basic x' } as unknown,
  session: { ok: true, roles: ['eleve'], ecrans: { fiche: { consulter: 'lecture' } } as Record<string, Record<string, string>> },
};

vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: async () => etat.creds }));
vi.mock('@/lib/sis/session', () => ({ sessionSis: async () => etat.session }));

// La base n'est pas l'objet de ces épreuves : si une route l'atteint, c'est
// déjà qu'elle a laissé passer quelqu'un.
const baseAtteinte = vi.fn();
vi.mock('@/db/client', () => ({
  baseSis: () => {
    baseAtteinte();
    throw new Error('la route a interrogé la base alors qu’elle aurait dû refuser');
  },
}));
vi.mock('@/lib/sis/annuaire', () => ({ constaterComptes: async () => new Map() }));
vi.mock('@/lib/sis/trace', () => ({ tracer: async () => {} }));

const requete = { json: async () => ({}), headers: { get: () => null } } as never;

async function routes() {
  vi.resetModules();
  return {
    personnes: await import('@/app/api/sis/personnes/route'),
    invitations: await import('@/app/api/sis/invitations/route'),
    classes: await import('@/app/api/sis/classes/route'),
  };
}

describe('épreuves d’attaque — un eleve n’atteint rien de la scolarité', () => {
  beforeEach(() => {
    baseAtteinte.mockClear();
    etat.creds = { username: 'eleve@mpstar.ma', serverUrl: 'https://mail.test', authHeader: 'Basic x' };
    etat.session = { ok: true, roles: ['eleve'], ecrans: { fiche: { consulter: 'lecture' } } };
  });

  it('ne lit pas la liste des personnes', async () => {
    const { personnes } = await routes();
    const reponse = await personnes.GET(requete);

    // 404 et non 403 : hors de portée est introuvable. Un 403 confirmerait
    // que l'écran existe.
    expect(reponse.status).toBe(404);
    expect(baseAtteinte).not.toHaveBeenCalled();
  });

  it('n’inscrit personne', async () => {
    const { personnes } = await routes();
    const reponse = await personnes.POST(requete);

    expect(reponse.status).toBe(404);
    expect(baseAtteinte).not.toHaveBeenCalled();
  });

  it('n’invite personne', async () => {
    const { invitations } = await routes();
    const reponse = await invitations.POST(requete);

    expect(reponse.status).toBe(404);
    expect(baseAtteinte).not.toHaveBeenCalled();
  });

  it('ne lit pas les classes du centre', async () => {
    const { classes } = await routes();
    const reponse = await classes.GET(requete);

    expect(reponse.status).toBe(404);
  });
});

describe('épreuves d’attaque — un lecteur n’écrit pas', () => {
  beforeEach(() => {
    baseAtteinte.mockClear();
    // `staff` consulte les inscriptions ; il ne les écrit pas.
    etat.session = {
      ok: true,
      roles: ['staff'],
      ecrans: { fiche: { consulter: 'lecture' }, inscriptions: { consulter: 'lecture' } },
    };
  });

  it('refuse l’inscription à qui n’a que la lecture', async () => {
    const { personnes } = await routes();
    const reponse = await personnes.POST(requete);

    // C'est l'action, et non l'écran, qui tranche : `inscriptions` est permis
    // en lecture, ce qui ne dit rien de l'écriture.
    expect(reponse.status).toBe(404);
    expect(baseAtteinte).not.toHaveBeenCalled();
  });

  it('refuse l’invitation à qui n’a que la lecture', async () => {
    const { invitations } = await routes();
    const reponse = await invitations.POST(requete);

    expect(reponse.status).toBe(404);
    expect(baseAtteinte).not.toHaveBeenCalled();
  });
});

describe('épreuves d’attaque — sans session, rien', () => {
  beforeEach(() => {
    baseAtteinte.mockClear();
    etat.creds = null;
  });

  it('rend 401 sur chaque route, et n’ouvre pas la base', async () => {
    const { personnes, invitations, classes } = await routes();

    for (const reponse of [
      await personnes.GET(requete),
      await personnes.POST(requete),
      await invitations.POST(requete),
      await classes.GET(requete),
    ]) {
      expect(reponse.status).toBe(401);
    }

    expect(baseAtteinte).not.toHaveBeenCalled();
  });
});
