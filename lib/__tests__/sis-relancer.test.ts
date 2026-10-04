import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * **Relancer** (0.18, lot 2) : qui a rejoint ne se réinvite pas — inviter
 * retire le mot de passe et ferme les sessions —, qui est invitée sans suite
 * reçoit un lien neuf.
 */
vi.mock('next/server', () => ({
  NextResponse: { json: (data: unknown, init?: { status?: number }) => ({ status: init?.status ?? 200, json: async () => data }) }
}));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/sis/garde', () => ({
  exigerEcran: async () => ({ ok: true, garde: { adresse: 'scol@mpstar.ma', session: { roles: ['staff'] } } })
}));
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: async () => ({ username: 'scol@mpstar.ma' }) }));
vi.mock('@/lib/sis/trace', () => ({ tracer: async () => {} }));
vi.mock('@/lib/identite/mode', () => ({ identiteDuSocle: () => true }));
const liens = vi.fn(async () => 'https://socle/fr/invitation?jeton=x');
vi.mock('@/lib/identite/invitation', () => ({ JOURS_D_INVITATION: 7, lienDInvitation: (...a: unknown[]) => liens(...(a as [])) }));
const envois = vi.fn(async () => {});
vi.mock('@/lib/sis/invitation', () => ({
  genererMotDePasseInitial: () => 'x',
  poserMotDePasseInitial: vi.fn(),
  expedierInvitation: (...a: unknown[]) => envois(...(a as [])),
  InvitationRefusee: class extends Error {}
}));
vi.mock('@/lib/sis/annuaire', () => ({
  constaterComptes: async (_c: unknown, adresses: string[]) => new Map(adresses.map((a) => [a, { etat: 'lie', id: a }]))
}));
vi.mock('@/lib/sis/acces', () => ({
  arriveesDesAdresses: async () => new Map([['rejointe@mpstar.ma', { rejointLe: new Date(), derniereConnexion: new Date() }]])
}));
const lignes = [
  { id: 'r', email: 'rejointe@mpstar.ma', prenom: 'R', nom: 'R', mailSecondaire: 'r@ailleurs.ma' },
  { id: 'a', email: 'attend@mpstar.ma', prenom: 'A', nom: 'A', mailSecondaire: 'a@ailleurs.ma' }
];
const chaine = (resultat: unknown): unknown =>
  new Proxy(function () {}, {
    get: (_c, k) => (k === 'then' ? (ok: (v: unknown) => unknown) => Promise.resolve(resultat).then(ok) : () => chaine(resultat))
  });
vi.mock('@/db/client', () => ({
  baseSis: () => ({ select: () => chaine(lignes), selectDistinct: () => chaine([{ id: 'mp2' }]), update: () => chaine(undefined), insert: () => chaine(undefined) })
}));

const { POST } = await import('@/app/api/sis/invitations/route');
const requete = (ids: string[]) => ({ json: async () => ({ ids }), headers: new Headers() }) as never;

beforeEach(() => {
  liens.mockClear();
  envois.mockClear();
});

describe('inviter une sélection', () => {
  it('qui a rejoint est écartée, sans lien ni courrier ; qui attend reçoit un lien neuf', async () => {
    const r = await POST(requete(['r', 'a']));
    const { resultats } = (await r.json()) as { resultats: Array<{ id: string; etat: string }> };
    expect(resultats).toEqual([
      { id: 'r', etat: 'deja_rejointe' },
      { id: 'a', etat: 'invitee' }
    ]);
    expect(liens).toHaveBeenCalledTimes(1);
    expect(liens).toHaveBeenCalledWith('attend@mpstar.ma', 'A A');
    expect(envois).toHaveBeenCalledTimes(1);
  });
});
