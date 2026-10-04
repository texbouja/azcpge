import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('next/server', () => ({
  NextResponse: {
    json: (data: unknown, init?: { status?: number }) => ({
      json: async () => data,
      status: init?.status ?? 200,
    }),
  },
}));

const getStalwartCredentials = vi.fn();
vi.mock('@/lib/stalwart/credentials', () => ({
  getStalwartCredentials: (...args: unknown[]) => getStalwartCredentials(...args),
}));

function mockRequest(body: unknown): unknown {
  return {
    json: async () => body,
    headers: { get: () => null },
    nextUrl: { searchParams: { get: () => null } },
  };
}

async function callRoute(body: unknown) {
  const { POST } = await import('@/app/api/translate/route');
  const res = (await POST(mockRequest(body) as Parameters<typeof POST>[0])) as unknown as {
    status: number;
    json: () => Promise<Record<string, unknown>>;
  };
  return { status: res.status, body: await res.json() };
}

describe('translate route authentication (#903)', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    fetchSpy = vi.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it('returns 401 without a session and never contacts a backend', async () => {
    getStalwartCredentials.mockResolvedValue(null);

    const { status, body } = await callRoute({ text: 'Hallo Welt', target: 'en' });

    expect(status).toBe(401);
    expect(body).toEqual({ error: 'Not authenticated' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('keeps validating the body once a session is present', async () => {
    getStalwartCredentials.mockResolvedValue({ serverUrl: 'https://mail.example.com', authHeader: 'Basic x' });
    vi.stubEnv('LIBRETRANSLATE_URL', 'http://traduction.interne');

    const { status } = await callRoute({ text: '   ', target: 'en' });

    expect(status).toBe(400);
  });

  // azcpge 0.17 : sans moteur à nous, rien ne part chez MyMemory.
  it('is closed without our own engine, and never contacts MyMemory', async () => {
    getStalwartCredentials.mockResolvedValue({ serverUrl: 'https://mail.example.com', authHeader: 'Basic x' });
    vi.stubEnv('LIBRETRANSLATE_URL', '');

    const { status } = await callRoute({ text: 'Hallo Welt', target: 'en', source: 'de' });

    expect(status).toBe(404);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('never chooses MyMemory, even when asked', async () => {
    getStalwartCredentials.mockResolvedValue({ serverUrl: 'https://mail.example.com', authHeader: 'Basic x' });
    vi.stubEnv('LIBRETRANSLATE_URL', 'http://traduction.interne');
    fetchSpy.mockResolvedValue(
      new Response(JSON.stringify({ translatedText: 'Hello world', detectedLanguage: { language: 'de' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await callRoute({ text: 'Hallo Welt', target: 'en', source: 'de', provider: 'mymemory' });

    expect(String(fetchSpy.mock.calls[0]?.[0])).toContain('traduction.interne');
  });
});
