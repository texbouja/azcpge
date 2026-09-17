import v8 from 'node:v8';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const loggerError = vi.fn();

vi.mock('next/server', () => ({
  NextResponse: {
    json: (data: unknown, init?: { status?: number; headers?: unknown }) => ({
      status: init?.status ?? 200,
      headers: init?.headers,
      json: async () => data,
    }),
  },
}));

vi.mock('@/lib/logger', () => ({
  logger: {
    error: loggerError,
  },
}));

describe('health route', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    loggerError.mockReset();
  });

  it('returns healthy for the basic liveness probe even when heap usage is high', async () => {
    vi.spyOn(process, 'memoryUsage').mockReturnValue({
      rss: 120_000_000,
      heapTotal: 45_000_000,
      heapUsed: 43_000_000,
      external: 8_000_000,
      arrayBuffers: 1_000_000,
    });

    const { GET } = await import('@/app/api/health/route');
    const response = await GET({ nextUrl: new URL('http://localhost/api/health') } as never);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      status: 'healthy',
    });
    expect(payload.warnings).toBeUndefined();
  });

  it('returns degraded diagnostics in detailed mode without failing the probe', async () => {
    // The route divides heapUsed by V8's real heap_size_limit, which the
    // machine picks from its RAM - so absolute byte fixtures land in a
    // different warning band on every host (4 GB used is 90% of a 4.4 GB
    // limit, but 170% of the 2.35 GB a smaller box hands out, which is the
    // "very high" band). Size the fixture from the limit itself and the
    // band is the same everywhere.
    const heapSizeLimit = v8.getHeapStatistics().heap_size_limit;
    const heapUsed = Math.round(heapSizeLimit * 0.9);
    const heapTotal = Math.round(heapSizeLimit * 0.92);

    vi.spyOn(process, 'memoryUsage').mockReturnValue({
      rss: 120_000_000,
      heapTotal,
      heapUsed,
      external: 8_000_000,
      arrayBuffers: 1_000_000,
    });
    vi.spyOn(process, 'uptime').mockReturnValue(123.45);

    const { GET } = await import('@/app/api/health/route');
    const response = await GET({ nextUrl: new URL('http://localhost/api/health?detailed=true') } as never);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.status).toBe('degraded');
    expect(payload.memory).toMatchObject({
      heapUsed,
      heapTotal,
      rss: 120_000_000,
      external: 8_000_000,
    });
    expect(payload.memory.heapSizeLimit).toBeGreaterThan(0);
    expect(payload.warnings).toEqual([
      expect.stringContaining('V8 heap usage is high'),
    ]);
  });

  it('keeps HEAD as a stable liveness probe', async () => {
    const { HEAD } = await import('@/app/api/health/route');
    const response = await HEAD();

    expect(response.status).toBe(200);
  });

  it('returns 503 when collecting health diagnostics throws', async () => {
    vi.spyOn(process, 'memoryUsage').mockImplementation(() => {
      throw new Error('boom');
    });

    const { GET } = await import('@/app/api/health/route');
    const response = await GET({ nextUrl: new URL('http://localhost/api/health') } as never);
    const payload = await response.json();

    expect(response.status).toBe(503);
    expect(payload).toMatchObject({
      status: 'unhealthy',
      reason: 'boom',
    });
    expect(loggerError).toHaveBeenCalledWith('Health check failed', { error: 'boom' });
  });
});