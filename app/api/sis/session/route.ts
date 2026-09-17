import { NextRequest, NextResponse } from 'next/server';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { sessionSis } from '@/lib/sis/session';
import { logger } from '@/lib/logger';

/**
 * GET /api/sis/session — les rôles du compte courant, et ses écrans.
 *
 * La résolution se fait avec les credentials chiffrés du compte qui demande :
 * rien n'est lu dans l'annuaire que ce compte ne pourrait lire lui-même. La
 * réponse `{ roles, ecrans }` sert de garde à tout le module — jamais une
 * confiance côté client : « cacher ne fait pas interdire ».
 */
export async function GET(request: NextRequest) {
  const creds = await getStalwartCredentials(request);

  if (!creds) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  }

  const session = await sessionSis(creds);

  if (!session.ok) {
    logger.warn('SIS : la session n’a pas pu être résolue', {
      cause: session.cause,
      error: session.erreur
    });

    return NextResponse.json(
      {
        error:
          session.cause === 'stalwart'
            ? 'Stalwart injoignable'
            : 'La base SIS est injoignable'
      },
      { status: session.cause === 'stalwart' ? 502 : 503 }
    );
  }

  return NextResponse.json({ roles: session.roles, ecrans: session.ecrans });
}
