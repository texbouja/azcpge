import { NextRequest, NextResponse } from 'next/server';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { lireRolesDuCompte } from '@/lib/sis/roles';
import { ecransPourRoles, rolesConnus } from '@/lib/sis/rbac';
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

  let roles: string[];

  try {
    roles = await lireRolesDuCompte(creds);
  } catch (error) {
    logger.warn('SIS : la résolution des rôles a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'Stalwart injoignable' }, { status: 502 });
  }

  // L'étalon nu n'a rien à demander à la base : aucun rôle, aucun écran.
  if (roles.length === 0) {
    return NextResponse.json({ roles: [], ecrans: {} });
  }

  try {
    // Le vocabulaire des rôles maison est celui du RBAC d'écran : les
    // descriptions built-in (« User ») restent dehors, et un rôle sans
    // écran n'est pas un rôle du SIS.
    const connus = await rolesConnus();
    const maison = roles.filter((role) => connus.has(role));
    const ecrans = await ecransPourRoles(maison);

    return NextResponse.json({ roles: maison, ecrans });
  } catch (error) {
    logger.error('SIS : la base ne répond pas', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'La base SIS est injoignable' }, { status: 503 });
  }
}
