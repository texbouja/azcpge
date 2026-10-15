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

import { isStaticAssetPath, proxy } from '@/proxy';
import { NextRequest } from 'next/server';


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

/** La garde d'origine du socle (0.41, lot 2) : `/api/` entier, et le relais JMAP, qui signe un jeton depuis le cookie. */
describe('la garde d’origine — le socle', () => {
  const HOTE = 'az.mpstar.ma';
  const ecrire = (chemin: string, entetes: Record<string, string>) =>
    proxy(new NextRequest(`https://${HOTE}${chemin}`, { method: 'POST', headers: { host: HOTE, 'content-type': 'application/json', ...entetes }, body: '{}' }));
  const VOISIN = { 'sec-fetch-site': 'same-site', origin: 'https://office.mpstar.ma' };

  it('refuse une écriture d’un sous-domaine voisin sur le relais JMAP et sur les routes du socle', async () => {
    for (const chemin of ['/jmap', '/jmap/', '/jmap/upload/x', '/api/lms/mur', '/api/sis/invitations', '/api/identite/activite']) {
      expect((await ecrire(chemin, VOISIN)).status, chemin).toBe(403);
    }
  });
  it('un chemin échappé ne contourne pas la garde', async () => {
    expect((await ecrire('/api/%6cms/mur', VOISIN)).status).toBe(403);
  });
  it('laisse passer la même origine, et un appel de serveur à serveur', async () => {
    expect((await ecrire('/jmap/', { 'sec-fetch-site': 'same-origin', origin: `https://${HOTE}` })).status).not.toBe(403);
    expect((await ecrire('/api/taches/horloge', {})).status).not.toBe(403);
  });
  it('WOPI garde son exemption : OnlyOffice appelle avec son propre jeton', async () => {
    expect((await ecrire('/api/wopi/files/abc/contents', VOISIN)).status).not.toBe(403);
  });
});
