import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// /api/admin/auth under the three `stalwartAdminAccess` modes (#870):
//   auto     - the applicative administrator (Stalwart role `admin`) is
//              auto-signed-in
//   password - shield stays, but the Bulwark admin password is required
//   off      - Stalwart admin status is ignored entirely
//
// The admin detection is the SIS role resolution (`lib/sis/session.ts`):
// the `/api/account` whoami names the tier, tier-1 accounts read their own
// roles in the directory, and only the `admin` role opens the dashboard.
// The old `x:Account/query` probe is gone - it detected `sysAccountQuery`,
// which `staff` receives in lot 4.

vi.mock('next/server', () => ({
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({
      json: async () => data,
      status: init?.status ?? 200,
    }),
  },
}));

vi.mock('@/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const state = {
  config: {} as Record<string, unknown>,
  adminPasswordConfigured: false,
  hasAdminSession: false,
  /** What the `/api/account` whoami returns - the account's tier. */
  whoamiPermissions: ['sysAccountGet', 'sysRoleGet'],
  /** What `x:Role/get` returns - the house roles the account carries. */
  roleDescriptions: ['admin'],
  /** Whether the SIS database answers at all - the probe must not care. */
  sisDatabaseDown: false,
};

vi.mock('@/lib/admin/config-manager', () => ({
  configManager: {
    ensureLoaded: vi.fn().mockResolvedValue(undefined),
    get: (key: string, defaultValue?: unknown) =>
      key in state.config ? state.config[key] : defaultValue,
  },
}));

const verifyAdminPassword = vi.fn();
vi.mock('@/lib/admin/password', () => ({
  initAdminPassword: vi.fn().mockResolvedValue(true),
  isAdminEnabled: () => state.adminPasswordConfigured,
  verifyAdminPassword: (...args: unknown[]) => verifyAdminPassword(...args),
  updateLastLogin: vi.fn().mockResolvedValue(undefined),
  getAdminMeta: () => null,
}));

const setAdminSessionCookie = vi.fn();
vi.mock('@/lib/admin/session', () => ({
  setAdminSessionCookie: (...args: unknown[]) => setAdminSessionCookie(...args),
  clearAdminSessionCookie: vi.fn(),
  requireAdminAuth: async () => (state.hasAdminSession ? { role: 'admin' } : { error: 'unauthorized' }),
  getClientIP: () => '127.0.0.1',
  isSameOriginRequest: () => true,
}));

vi.mock('@/lib/admin/rate-limit', () => ({
  checkRateLimit: () => ({ allowed: true, retryAfterMs: 0 }),
}));

const auditLog = vi.fn();
vi.mock('@/lib/admin/audit', () => ({
  auditLog: (...args: unknown[]) => auditLog(...args),
}));

vi.mock('@/lib/stalwart/credentials', () => ({
  getStalwartCredentials: async () => ({
    serverUrl: 'https://mail.example.com',
    authHeader: 'Bearer token',
    username: 'admin@example.com',
  }),
}));

// The screen RBAC lives in the SIS database. The admin probe must never
// reach it - `state.sisDatabaseDown` lets a test prove exactly that.
vi.mock('@/lib/sis/rbac', () => ({
  rolesConnus: async () => {
    if (state.sisDatabaseDown) throw new Error('sis-db unreachable');
    return new Set(['admin', 'eleve', 'tutor', 'staff', 'superStaff']);
  },
  ecransPourRoles: async () => {
    if (state.sisDatabaseDown) throw new Error('sis-db unreachable');
    return {};
  },
}));

// A Stalwart answering the SIS role resolution: the whoami, the session
// document, and the two JMAP calls a tier-1 account makes. Every response
// carries `status` and `headers` - `postJmap` reads both to follow
// redirects by hand.
const reponse = (corps: unknown) => ({
  ok: true,
  status: 200,
  headers: { get: () => null },
  json: async () => corps,
});

const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  if (url.endsWith('/api/account')) {
    return reponse({ permissions: state.whoamiPermissions, edition: 'community', locale: 'en-US' });
  }
  if (url.endsWith('/jmap/session') || url.endsWith('/.well-known/jmap')) {
    return reponse({ primaryAccounts: { 'urn:stalwart:jmap': 'a' } });
  }
  if (init?.method === 'POST' && url.endsWith('/jmap/')) {
    const body = JSON.parse(String(init.body)) as { methodCalls: [string, unknown][] };
    if (body.methodCalls[0][0] === 'x:Account/get') {
      return reponse({
        methodResponses: [
          ['x:Account/get', { list: [{ id: 'a', roles: { '@type': 'Custom', roleIds: { i: true } } }] }, 'compte'],
        ],
      });
    }
    return reponse({
      methodResponses: [
        ['x:Role/get', { list: state.roleDescriptions.map((description) => ({ id: 'i', description })) }, 'roles'],
      ],
    });
  }
  return { ok: false, status: 404, headers: { get: () => null }, json: async () => ({}) };
});

type RouteResponse = { status: number; json: () => Promise<Record<string, unknown>> };

async function loadRoute() {
  // Fresh module per test so the per-credential admin-check cache can't leak
  // an "is admin" verdict from one mode into the next.
  vi.resetModules();
  return import('@/app/api/admin/auth/route');
}

async function callGet() {
  const { GET } = await loadRoute();
  const res = (await GET({} as Parameters<typeof GET>[0])) as unknown as RouteResponse;
  return { status: res.status, body: await res.json() };
}

async function callPost(body: Record<string, unknown>) {
  const { POST } = await loadRoute();
  const request = { json: async () => body } as Parameters<typeof POST>[0];
  const res = (await POST(request)) as unknown as RouteResponse;
  return { status: res.status, body: await res.json() };
}

describe('admin auth route - stalwartAdminAccess modes (#870)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.config = {};
    state.adminPasswordConfigured = false;
    state.hasAdminSession = false;
    state.whoamiPermissions = ['sysAccountGet', 'sysRoleGet'];
    state.roleDescriptions = ['admin'];
    state.sisDatabaseDown = false;
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('auto (default)', () => {
    it('reports the role-admin and allows auto-login even without an admin password', async () => {
      const { body } = await callGet();
      expect(body).toMatchObject({ enabled: false, authenticated: false, stalwartAdmin: true, stalwartAutoLogin: true });

      const login = await callPost({ stalwartAuth: true });
      expect(login.status).toBe(200);
      expect(setAdminSessionCookie).toHaveBeenCalledTimes(1);
      expect(auditLog).toHaveBeenCalledWith('admin.login', { method: 'stalwart' }, '127.0.0.1');
    });

    it('withholds the dashboard from an account with no house role (the bare standard)', async () => {
      state.whoamiPermissions = ['jmapEmailGet'];
      state.roleDescriptions = [];

      const { body } = await callGet();
      expect(body).toMatchObject({ stalwartAdmin: false, stalwartAutoLogin: false });

      const login = await callPost({ stalwartAuth: true });
      expect(login.status).toBe(403);
      expect(setAdminSessionCookie).not.toHaveBeenCalled();
    });

    it('withholds the dashboard from a tier-1 account whose role is not admin', async () => {
      state.roleDescriptions = ['superStaff'];

      const { body } = await callGet();
      expect(body).toMatchObject({ stalwartAdmin: false, stalwartAutoLogin: false });
    });

    it('keeps the applicative administrator in when the SIS database is down', async () => {
      // Two hosts, two administrators: `sisadmin@` administers the
      // application here, on the socle, and its role comes from the
      // directory alone. The SIS database holds what the module shows, not
      // who administers - a stopped `sis-db` container switches the SIS
      // module off, it does not lock the dashboard.
      state.sisDatabaseDown = true;

      const { body } = await callGet();
      expect(body).toMatchObject({ stalwartAdmin: true, stalwartAutoLogin: true });

      const login = await callPost({ stalwartAuth: true });
      expect(login.status).toBe(200);
    });

    it('fails closed when Stalwart cannot be reached', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => ({ ok: false, status: 503, headers: { get: () => null }, json: async () => ({}) }))
      );

      const { body } = await callGet();
      expect(body).toMatchObject({ stalwartAdmin: false, stalwartAutoLogin: false });
    });
  });

  describe('password', () => {
    beforeEach(() => {
      state.config.stalwartAdminAccess = 'password';
      state.adminPasswordConfigured = true;
    });

    it('still flags the role-admin (shield stays) but withholds auto-login', async () => {
      const { body } = await callGet();
      expect(body).toMatchObject({ enabled: true, authenticated: false, stalwartAdmin: true, stalwartAutoLogin: false });
    });

    it('rejects a stalwartAuth login attempt without touching the session cookie', async () => {
      const login = await callPost({ stalwartAuth: true });
      expect(login.status).toBe(403);
      expect(setAdminSessionCookie).not.toHaveBeenCalled();
      expect(auditLog).toHaveBeenCalledWith(
        'admin.login_failed',
        expect.objectContaining({ method: 'stalwart', reason: 'auto_login_disabled', mode: 'password' }),
        '127.0.0.1',
      );
    });

    it('accepts the admin password as usual', async () => {
      verifyAdminPassword.mockResolvedValueOnce(true);
      const login = await callPost({ password: 'correct horse' });
      expect(login.status).toBe(200);
      expect(setAdminSessionCookie).toHaveBeenCalledTimes(1);
    });

    it('reports the dashboard as disabled when no admin password exists (no lock-in via Stalwart)', async () => {
      state.adminPasswordConfigured = false;
      const { body } = await callGet();
      expect(body).toMatchObject({ enabled: false, authenticated: false, stalwartAdmin: false, stalwartAutoLogin: false });
    });
  });

  describe('off', () => {
    beforeEach(() => {
      state.config.stalwartAdminAccess = 'off';
      state.adminPasswordConfigured = true;
    });

    it('ignores Stalwart admin status entirely and never asks Stalwart', async () => {
      const { body } = await callGet();
      expect(body).toMatchObject({ enabled: true, authenticated: false, stalwartAdmin: false, stalwartAutoLogin: false });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('rejects stalwartAuth logins', async () => {
      const login = await callPost({ stalwartAuth: true });
      expect(login.status).toBe(403);
      expect(setAdminSessionCookie).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('keeps the password login working', async () => {
      verifyAdminPassword.mockResolvedValueOnce(true);
      const login = await callPost({ password: 'correct horse' });
      expect(login.status).toBe(200);
      expect(setAdminSessionCookie).toHaveBeenCalledTimes(1);
    });
  });

  it('treats an unrecognised mode value as "off" (fail closed)', async () => {
    state.config.stalwartAdminAccess = 'yes-please';
    state.adminPasswordConfigured = true;

    const { body } = await callGet();
    expect(body).toMatchObject({ stalwartAdmin: false, stalwartAutoLogin: false });

    const login = await callPost({ stalwartAuth: true });
    expect(login.status).toBe(403);
    expect(setAdminSessionCookie).not.toHaveBeenCalled();
  });
});
