import { NextRequest, NextResponse } from 'next/server';
import { marquerLues } from '@/lib/notifications/gardees';
import { compteDeLaSession } from '@/lib/notifications/compte';
import { logger } from '@/lib/logger';

/**
 * POST `{ ids? }` — **marquer lues** celles-ci, ou toutes (chantier 0.04.7,
 * lot 3). Le service worker l'appelle au toucher d'une notification : si
 * un autre compte est ouvert, rien ne change pour le destinataire.
 */
export async function POST(request: NextRequest) {
  try {
    const qui = await compteDeLaSession(request);
    if ('reponse' in qui) return qui.reponse;
    const corps = (await request.json().catch(() => ({}))) as { ids?: unknown };
    const ids = Array.isArray(corps.ids) ? corps.ids.filter((i): i is number => Number.isSafeInteger(i)).slice(0, 200) : undefined;
    if (ids && ids.length === 0) return NextResponse.json({ ok: true });
    await marquerLues(qui.adresse, ids);
    return NextResponse.json({ ok: true });
  } catch (error) {
    logger.error('Notifications : lues', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
