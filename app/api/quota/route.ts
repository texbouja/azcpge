import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { mesurerLeQuota } from '@/lib/sis/quota';
import { logger } from '@/lib/logger';

/**
 * GET /api/quota — **la place prise par qui la demande** (0.10.4, lot 2) :
 * ses fichiers, ses pièces du LMS, son quota. À tout compte connecté, pour
 * lui seul : la personne se lit dans la session.
 */
export async function GET(request: NextRequest) {
  const creds = await getStalwartCredentials(request);
  if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  try {
    return NextResponse.json(await mesurerLeQuota(creds, baseSis()));
  } catch (error) {
    logger.error('Quota : la mesure a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
