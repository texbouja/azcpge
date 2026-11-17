import { NextRequest, NextResponse } from 'next/server';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { sessionSis } from '@/lib/sis/session';
import { logger } from '@/lib/logger';
import { baseSis } from '@/db/client';
import { pairesDuLecteur } from '@/lib/sis/rapports-portee';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';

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

  // *Rapports de colle* s'ouvre au professeur d'une classe (0.04.10), pas au
  // colleur sans classe : son rôle le lui donne, son métier le lui retire.
  let ecrans = session.ecrans ?? {};
  if (ecrans.rapports_colles) {
    try {
      const base = baseSis();
      const annee = anneeScolaire(jourDuCentre(new Date(), (await lireLaConfiguration(base)).fuseau));
      const paires = await pairesDuLecteur(base, creds.username, session.roles ?? [], annee);
      if (paires && !paires.length) ecrans = Object.fromEntries(Object.entries(ecrans).filter(([e]) => e !== 'rapports_colles'));
    } catch (error) {
      logger.warn('SIS : les rapports de colle du lecteur ne se sont pas lus', { error: error instanceof Error ? error.message : 'inconnu' });
    }
  }

  // L'adresse : un compte de fonction (0.15.8) n'a pas de client JMAP pour la dire.
  return NextResponse.json({ roles: session.roles, ecrans, adresse: creds.username });
}
