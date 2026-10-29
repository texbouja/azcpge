import { NextRequest, NextResponse } from 'next/server';
import { abonnementLu, detacher, estRattache, inscrire } from '@/lib/notifications/appareils';
import { logger } from '@/lib/logger';
import { compteDeLaSession } from '@/lib/notifications/compte';

/**
 * **Ce navigateur et ce compte** (chantier 0.04.7, lot 2).
 *
 * GET ?endpoint= — `{ rattache }` ; PUT `PushSubscription.toJSON()` —
 * rattacher le compte ; DELETE `{ endpoint }` — le détacher. Un compte n'agit
 * que sur son propre rattachement.
 */
const invalide = () => NextResponse.json({ error: 'invalide' }, { status: 400 });

function echec(error: unknown) {
  logger.error('Notifications : appareil', { error: error instanceof Error ? error.message : 'inconnu' });
  return NextResponse.json({ error: 'indisponible' }, { status: 503 });
}

export async function GET(request: NextRequest) {
  try {
    const qui = await compteDeLaSession(request);
    if ('reponse' in qui) return qui.reponse;
    const endpoint = request.nextUrl.searchParams.get('endpoint');
    if (!endpoint) return invalide();
    return NextResponse.json({ rattache: await estRattache(qui.adresse, endpoint) });
  } catch (error) {
    return echec(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const qui = await compteDeLaSession(request);
    if ('reponse' in qui) return qui.reponse;
    const abonnement = abonnementLu(await request.json().catch(() => null));
    if (!abonnement) return invalide();
    await inscrire(qui.adresse, abonnement);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const qui = await compteDeLaSession(request);
    if ('reponse' in qui) return qui.reponse;
    const corps = (await request.json().catch(() => ({}))) as { endpoint?: unknown };
    if (typeof corps.endpoint !== 'string') return invalide();
    await detacher(qui.adresse, corps.endpoint);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
