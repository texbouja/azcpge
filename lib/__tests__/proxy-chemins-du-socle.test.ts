import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/admin/config-manager', () => ({
  configManager: {
    ensureLoaded: vi.fn(async () => {}),
    get: vi.fn((_key: string, fallback: unknown) => fallback),
    getPolicy: vi.fn(() => ({ features: { pluginsEnabled: false } })),
  },
}));
vi.mock('@/lib/setup/state', () => ({ detectSetupState: vi.fn(() => 'configured') }));
vi.mock('@/lib/admin/csp-frame-origins', () => ({ getEnabledPluginFrameOrigins: vi.fn(async () => []) }));
vi.mock('next-intl/middleware', async () => {
  const { NextResponse } = await import('next/server');
  return { default: () => () => NextResponse.next() };
});

import { isStaticAssetPath } from '@/proxy';


/** Ce qui est vraiment statique dans le socle (0.41, lot 1, GHSA-xvjh) : les dossiers du socle en plus de ceux de l'amont. */
describe('isStaticAssetPath — le socle', () => {
  it('ses dossiers publics', () => {
    expect(isStaticAssetPath('/fonts/fira-sans-latin-400-normal.woff2')).toBe(true);
    expect(isStaticAssetPath('/katex/katex.min.css')).toBe(true);
    expect(isStaticAssetPath('/screenshot-540x720.png')).toBe(true);
  });
  it('une page du socle dont le dernier segment a un point garde ses en-têtes', () => {
    expect(isStaticAssetPath('/fr/files/rapport.pdf')).toBe(false);
    expect(isStaticAssetPath('/fr/mail/message/x.eml')).toBe(false);
    expect(isStaticAssetPath('/fr/lms/editeurs/markdown/cours.md')).toBe(false);
  });
});
