import { NextRequest, NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { parametres } from '@/db/schema';
import { getClientIP } from '@/lib/admin/session';
import { gardeAdminDuSocle } from '@/lib/admin/garde-socle';
import { auditLog } from '@/lib/admin/audit';
import { CLE_SCAN_PAGES, ConfigurationIncomplete, lireLaConfiguration, pagesDeScanLisibles } from '@/lib/sis/configuration';
import { logger } from '@/lib/logger';

/**
 * GET / PUT /api/admin/centre — **ce que la console règle du centre**, hors
 * plafonds : le fuseau, en lecture (il se pose à l'ouverture du centre ; le
 * changer déplacerait toutes les heures posées), et les pages d'un scan.
 * Paramètres › SIS › *Limites* les montre à tous, en lecture.
 */
export async function GET(request: NextRequest) {
  const g = await gardeAdminDuSocle(request);
  if ('reponse' in g) return g.reponse;
  try {
    const { fuseau, scanPagesMax } = await lireLaConfiguration(baseSis());
    return NextResponse.json({ fuseau, scanPagesMax });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('Console : la configuration du centre ne s’est pas lue', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}

/** PUT `{ scanPagesMax }`. */
export async function PUT(request: NextRequest) {
  const g = await gardeAdminDuSocle(request);
  if ('reponse' in g) return g.reponse;
  const corps = (await request.json().catch(() => ({}))) as { scanPagesMax?: unknown };
  const pages = pagesDeScanLisibles(corps.scanPagesMax);
  if (!pages) return NextResponse.json({ error: 'pages_invalides' }, { status: 400 });
  const par = g.creds.username.trim().toLowerCase();
  try {
    const base = baseSis();
    await base
      .insert(parametres)
      .values({ cle: CLE_SCAN_PAGES, valeur: String(pages), modifiePar: par })
      .onConflictDoUpdate({ target: parametres.cle, set: { valeur: String(pages), modifiePar: par, modifieLe: sql`now()` } });
    await auditLog('centre.scan_pages', { scanPagesMax: pages }, getClientIP(request));
    const { fuseau, scanPagesMax } = await lireLaConfiguration(base);
    return NextResponse.json({ fuseau, scanPagesMax });
  } catch (error) {
    logger.error('Console : les pages d’un scan ne se sont pas écrites', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
