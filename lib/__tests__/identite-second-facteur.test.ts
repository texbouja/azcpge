import { beforeEach, describe, expect, it, vi } from 'vitest';

// 0.15.2, B4 : pour les rôles qui administrent, Google se lie sous TOTP, et
// l'entrée par Google attend le code.

const etat = { session: null as null | { user: Record<string, unknown> } };
vi.mock('better-auth/api', () => {
  class APIError extends Error {
    constructor(
      readonly status: string,
      readonly body: { message: string }
    ) {
      super(body.message);
    }
  }
  return { APIError, createAuthMiddleware: (f: unknown) => f, getSessionFromCtx: async () => etat.session };
});
const cookies = { supprime: 0 };
vi.mock('better-auth/cookies', () => ({ deleteSessionCookie: () => (cookies.supprime += 1) }));
vi.mock('better-auth/crypto', () => ({ generateRandomString: () => 'x'.repeat(20) }));

const { apresLeRetourDeGoogle, avantLeSecondFacteur, exigeLeTotpPourGoogle } = await import('@/lib/identite/second-facteur');

const contexte = (path: string, extra: Record<string, unknown> = {}) => {
  const ctx = {
    path,
    body: {},
    redirige: null as string | null,
    signe: null as string | null,
    context: {
      newSession: null as unknown,
      setNewSession: vi.fn(),
      secret: 's',
      createAuthCookie: (nom: string) => ({ name: nom, attributes: {} }),
      internalAdapter: {
        findAccounts: vi.fn(async () => [] as Array<{ providerId: string }>),
        deleteSession: vi.fn(),
        createVerificationValue: vi.fn()
      }
    },
    setSignedCookie: vi.fn(async (_n: string, v: string) => {
      ctx.signe = v;
    }),
    redirect: (url: string) => {
      ctx.redirige = url;
      return new Error(`redirect ${url}`);
    },
    ...extra
  };
  return ctx;
};
type Ctx = Parameters<typeof avantLeSecondFacteur>[0];

describe('exigeLeTotpPourGoogle', () => {
  it('les rôles qui administrent, et eux seuls', () => {
    expect(exigeLeTotpPourGoogle('admin')).toBe(true);
    expect(exigeLeTotpPourGoogle('tutor,staff')).toBe(true);
    expect(exigeLeTotpPourGoogle('superStaff')).toBe(true);
    expect(exigeLeTotpPourGoogle('tutor')).toBe(false);
    expect(exigeLeTotpPourGoogle('eleve')).toBe(false);
    expect(exigeLeTotpPourGoogle(null)).toBe(false);
  });
});

describe('avantLeSecondFacteur', () => {
  beforeEach(() => {
    etat.session = null;
  });

  it('lier Google sans TOTP se refuse à un rôle qui administre', async () => {
    etat.session = { user: { id: 'u', role: 'staff', twoFactorEnabled: false } };
    const ctx = contexte('/link-social', { body: { provider: 'google' } });
    await expect(avantLeSecondFacteur(ctx as unknown as Ctx)).rejects.toThrow('totp_requis');
  });

  it('avec TOTP, ou pour un professeur, la liaison passe', async () => {
    etat.session = { user: { id: 'u', role: 'staff', twoFactorEnabled: true } };
    await expect(avantLeSecondFacteur(contexte('/link-social', { body: { provider: 'google' } }) as unknown as Ctx)).resolves.toBeUndefined();
    etat.session = { user: { id: 'u', role: 'tutor', twoFactorEnabled: false } };
    await expect(avantLeSecondFacteur(contexte('/link-social', { body: { provider: 'google' } }) as unknown as Ctx)).resolves.toBeUndefined();
  });

  it('retirer le TOTP se refuse tant que Google est lié', async () => {
    etat.session = { user: { id: 'u', role: 'admin', twoFactorEnabled: true } };
    const ctx = contexte('/two-factor/disable');
    ctx.context.internalAdapter.findAccounts.mockResolvedValue([{ providerId: 'credential' }, { providerId: 'google' }]);
    await expect(avantLeSecondFacteur(ctx as unknown as Ctx)).rejects.toThrow('google_lie');
    ctx.context.internalAdapter.findAccounts.mockResolvedValue([{ providerId: 'credential' }]);
    await expect(avantLeSecondFacteur(ctx as unknown as Ctx)).resolves.toBeUndefined();
  });
});

describe('apresLeRetourDeGoogle', () => {
  const nouvelle = (user: Record<string, unknown>) => ({ session: { token: 't' }, user: { id: 'u', ...user } });

  it('un rôle qui administre, avec TOTP : la session attend le code', async () => {
    const ctx = contexte('/callback/:id');
    ctx.context.newSession = nouvelle({ role: 'superStaff', twoFactorEnabled: true });
    await expect(apresLeRetourDeGoogle(ctx as unknown as Ctx)).rejects.toThrow('redirect /fr/login?socle=totp');
    expect(ctx.context.internalAdapter.deleteSession).toHaveBeenCalledWith('t');
    expect(ctx.signe).toMatch(/^2fa-/);
    expect(ctx.context.internalAdapter.createVerificationValue).toHaveBeenCalledTimes(2);
  });

  it('un rôle qui administre, sans TOTP : l’entrée se refuse', async () => {
    const ctx = contexte('/callback/:id');
    ctx.context.newSession = nouvelle({ role: 'admin', twoFactorEnabled: false });
    await expect(apresLeRetourDeGoogle(ctx as unknown as Ctx)).rejects.toThrow('redirect /fr/login?socle=retour&error=totp_requis');
    expect(ctx.context.internalAdapter.deleteSession).toHaveBeenCalled();
    expect(ctx.signe).toBeNull();
  });

  it('un professeur entre par Google comme avant', async () => {
    const ctx = contexte('/callback/:id');
    ctx.context.newSession = nouvelle({ role: 'tutor', twoFactorEnabled: false });
    await expect(apresLeRetourDeGoogle(ctx as unknown as Ctx)).resolves.toBeUndefined();
    expect(ctx.context.internalAdapter.deleteSession).not.toHaveBeenCalled();
  });

  it('une liaison (sans session neuve) n’est pas touchée', async () => {
    const ctx = contexte('/callback/:id');
    await expect(apresLeRetourDeGoogle(ctx as unknown as Ctx)).resolves.toBeUndefined();
  });
});
