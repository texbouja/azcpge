import { NextRequest, NextResponse } from 'next/server';
import { gardeesDe } from '@/lib/notifications/gardees';
import { compteDeLaSession } from '@/lib/notifications/compte';
import { logger } from '@/lib/logger';

/** GET — **les dernières notifications du compte** et le nombre de non lues (chantier 0.04.7, lot 3). */
export async function GET(request: NextRequest) {
  try {
    const qui = await compteDeLaSession(request);
    if ('reponse' in qui) return qui.reponse;
    return NextResponse.json(await gardeesDe(qui.adresse), { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    logger.error('Notifications : liste', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
