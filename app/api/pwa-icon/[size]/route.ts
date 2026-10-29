import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import { configManager } from '@/lib/admin/config-manager';
import { fetchBrandingAsset } from '@/lib/admin/branding-asset';
import {
  matchDomainBranding,
  parseDomainBranding,
  pickRequestHost,
} from '@/lib/admin/domain-branding';

const VALID_SIZES = new Set([32, 48, 180, 192, 512]);

/**
 * **L'icône respire** (azcpge 0.01.3) : le dessin, ses marges transparentes
 * rognées, se replace avec de l'air. Ordinaire, il occupe 80 % du côté ;
 * `?masque`, 60 % sur un fond plein, pour tenir dans la zone sûre qu'Android
 * découpe (le disque central de 80 %), quelle que soit la forme.
 */
const PART = { libre: 0.8, masque: 0.6 } as const;

// Cache resized images keyed by (size, source URL) so admin re-uploads or URL
// changes invalidate the prior render instead of serving stale bytes forever.
const cache = new Map<string, Blob>();

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ size: string }> }
) {
  const { size: sizeParam } = await params;
  const size = parseInt(sizeParam, 10);

  if (!VALID_SIZES.has(size)) {
    return new NextResponse(`Invalid size. Allowed: ${[...VALID_SIZES].join(', ')}`, { status: 400 });
  }
  const forme: keyof typeof PART = req.nextUrl.searchParams.has('masque') ? 'masque' : 'libre';

  await configManager.ensureLoaded();
  const host = pickRequestHost(req);
  const domainOverrides = matchDomainBranding(
    host,
    parseDomainBranding(configManager.get<unknown>('domainBranding', [])),
  );
  const sources = configManager.getAllWithSources();
  const fond = configManager.get<string>('pwaBackgroundColor', '') || '#ffffff';
  const iconUrl =
    domainOverrides.pwaIconUrl ||
    domainOverrides.faviconUrl ||
    (sources.pwaIconUrl?.source !== 'default' ? (sources.pwaIconUrl?.value as string) : '') ||
    (sources.faviconUrl?.source !== 'default' ? (sources.faviconUrl?.value as string) : '') ||
    // Fall back to the built-in default so this endpoint ALWAYS returns an app
    // icon (custom if configured, else the bundled default). This lets callers
    // that can't run the custom-vs-default check themselves - notably the
    // service worker's notifications - use a single stable URL.
    `/icon-${size}x${size}.png`;

  const pngHeaders = {
    'Content-Type': 'image/png',
    'Cache-Control': 'public, max-age=86400',
    Vary: 'Host, X-Forwarded-Host',
  };

  const cacheKey = `${size}|${forme}|${fond}|${iconUrl}`;

  try {
    if (cache.has(cacheKey)) {
      return new NextResponse(cache.get(cacheKey)!, { headers: pngHeaders });
    }

    const sourceBuffer = await fetchBrandingAsset(iconUrl, 'PWA icon');
    const interieur = Math.round(size * PART[forme]);
    const dessin = await sharp(await sharp(sourceBuffer).ensureAlpha().trim().toBuffer())
      .resize(interieur, interieur, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .toBuffer();
    const resized = await sharp({
      create: { width: size, height: size, channels: 4, background: forme === 'masque' ? fond : { r: 0, g: 0, b: 0, alpha: 0 } }
    })
      .composite([{ input: dessin, gravity: 'center' }])
      .png()
      .toBuffer();

    const ab = new ArrayBuffer(resized.byteLength);
    new Uint8Array(ab).set(resized);
    const blob = new Blob([ab], { type: 'image/png' });
    cache.set(cacheKey, blob);

    return new NextResponse(blob, { headers: pngHeaders });
  } catch (err) {
    console.error('Failed to generate PWA icon:', err);
    return new NextResponse('Failed to generate icon', { status: 500 });
  }
}
