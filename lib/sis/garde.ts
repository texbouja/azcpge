import { NextRequest, NextResponse } from 'next/server';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { sessionSis, type SessionSis } from '@/lib/sis/session';
import { accesA, peutEcrire, type AccesEcran } from '@/lib/sis/rbac';
import { logger } from '@/lib/logger';

/**
 * **Le garde des routes du SIS — « cacher ne fait pas interdire ».**
 *
 * La barre latérale ne montre que les écrans permis, et c'est un confort, pas
 * une sécurité : une route se demande directement. Chaque route du module
 * passe donc par ici, et personne n'a le droit de faire confiance à ce que le
 * navigateur a envoyé.
 *
 * **La règle du 404, reprise de cpgesis** : ce qui est hors de portée est
 * *introuvable*, pas *refusé*. Un 403 sur la fiche d'un élève confirme que cet
 * élève existe ; un 404 ne dit rien. La distinction ne coûte rien à écrire et
 * se perd si on ne l'écrit pas tout de suite.
 *
 * L'action compte autant que l'écran. `rbac_ecrans` porte les deux, et c'est
 * ce que la session rend depuis le 18 sept. : demander *l'écran* seul
 * laisserait un lecteur écrire.
 */
export interface Garde {
  session: SessionSis & { roles: string[]; ecrans: NonNullable<SessionSis['ecrans']> };
  /** L'adresse du centre du compte qui agit — la clé de liaison, partout. */
  adresse: string;
  acces: AccesEcran;
}

/** Ce que rend le garde : soit de quoi travailler, soit la réponse à renvoyer. */
export type Verdict = { ok: true; garde: Garde } | { ok: false; reponse: NextResponse };

function introuvable(): NextResponse {
  // Hors de portée = introuvable. Le corps ne dit rien de plus que le statut.
  return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
}

/**
 * Exige que le compte courant ait accès à `action` sur `ecran`.
 *
 * `minimum` dit ce qu'il faut : `lecture` pour consulter, `ecriture` pour
 * modifier. Un accès `lecture` sur une action d'écriture est un refus — c'est
 * tout l'intérêt d'avoir gardé l'action.
 */
export async function exigerEcran(
  request: NextRequest,
  ecran: string,
  action: string,
  minimum: AccesEcran = 'lecture'
): Promise<Verdict> {
  const creds = await getStalwartCredentials(request);

  if (!creds) {
    // Pas de session : c'est le seul cas où l'on dit vraiment ce qui manque,
    // parce que la réponse attendue est « reconnecte-toi », pas « cherche
    // ailleurs ».
    return { ok: false, reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) };
  }

  const session = await sessionSis(creds);

  if (!session.ok) {
    logger.warn('SIS : garde — session non résolue', { cause: session.cause, error: session.erreur });

    return {
      ok: false,
      reponse: NextResponse.json(
        { error: session.cause === 'stalwart' ? 'Stalwart injoignable' : 'La base SIS est injoignable' },
        { status: session.cause === 'stalwart' ? 502 : 503 }
      )
    };
  }

  const ecrans = session.ecrans ?? {};
  const acces = accesA(ecrans, ecran, action);

  if (!acces || (minimum === 'ecriture' && !peutEcrire(ecrans, ecran, action))) {
    return { ok: false, reponse: introuvable() };
  }

  return {
    ok: true,
    garde: {
      session: { ...session, roles: session.roles ?? [], ecrans },
      adresse: creds.username.trim().toLowerCase(),
      acces
    }
  };
}
