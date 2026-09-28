import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth, getClientIP } from '@/lib/admin/session';
import { auditLog } from '@/lib/admin/audit';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { PLAFOND_MAX, PLAFOND_MIN, PlafondRefuse, lirePlafond, poserPlafond } from '@/lib/stalwart/partage';
import { logger } from '@/lib/logger';

/**
 * GET / PUT /api/admin/partage — **le plafond des destinataires d'un
 * partage** (0.20.1, lot 4), dans Stalwart, au nom du compte qui administre.
 * La plateforme peut vivre ailleurs qu'à az.mpstar.ma : la valeur se règle
 * ici, pas dans le code.
 */
function refus(error: unknown): NextResponse {
  if (error instanceof PlafondRefuse) return NextResponse.json({ error: error.code }, { status: error.code === 'sans_droit' ? 403 : 409 });
  logger.error('Admin : le plafond de partage est injoignable', { error: error instanceof Error ? error.message : 'inconnu' });
  return NextResponse.json({ error: 'indisponible' }, { status: 503 });
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminAuth(request);
  if ('error' in auth) return auth.error;
  const creds = await getStalwartCredentials(request);
  if (!creds) return NextResponse.json({ error: 'sans_session' }, { status: 400 });
  try {
    return NextResponse.json({ maxShares: await lirePlafond(creds), min: PLAFOND_MIN, max: PLAFOND_MAX });
  } catch (error) {
    return refus(error);
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requireAdminAuth(request);
  if ('error' in auth) return auth.error;
  const creds = await getStalwartCredentials(request);
  if (!creds) return NextResponse.json({ error: 'sans_session' }, { status: 400 });

  const corps = (await request.json().catch(() => ({}))) as { maxShares?: unknown };
  const valeur = Number(corps.maxShares);
  if (!Number.isInteger(valeur) || valeur < PLAFOND_MIN || valeur > PLAFOND_MAX) {
    return NextResponse.json({ error: 'valeur_invalide' }, { status: 400 });
  }
  try {
    const avant = await lirePlafond(creds);
    await poserPlafond(creds, valeur);
    await auditLog('sharing.maxShares', { avant, apres: valeur }, getClientIP(request));
    return NextResponse.json({ maxShares: valeur });
  } catch (error) {
    return refus(error);
  }
}
