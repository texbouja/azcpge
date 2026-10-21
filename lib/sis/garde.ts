import { NextRequest, NextResponse } from 'next/server';
import { assistance, estUneEcriture } from '@/lib/identite/en-assistance';
import { tracer } from '@/lib/sis/trace';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { sessionSis, type SessionSis } from '@/lib/sis/session';
import { accesA, ecransPourRoles, peutEcrire, rolesConnus, type AccesEcran } from '@/lib/sis/rbac';
import { rolesDuSocle } from '@/lib/identite/roles';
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
  /**
   * L'accès **de l'action demandée**, et d'elle seule.
   *
   * **Ce n'est pas le droit d'écrire.** Une route de lecture demande
   * `consulter`, dont l'accès vaut `lecture` pour la plupart des rôles : s'en
   * servir pour décider si l'écran montre ses boutons revient à les masquer à
   * qui a pourtant le droit d'écrire. Le défaut a été commis une fois en
   * 0.02.2, corrigé, puis refait quatre fois au chantier 0.03 — d'où `ecrit`,
   * ci-dessous, qui ne laisse pas le choix.
   */
  acces: AccesEcran;
  /**
   * **Ce compte peut-il écrire sur cet écran ?** La seule bonne façon de le
   * demander : elle interroge l'action `ecrire`, quelle que soit celle qui a
   * ouvert la porte.
   */
  ecrit: (ecran: string) => boolean;
  /**
   * **Ce compte peut-il cette action-ci sur cet écran ?**
   *
   * `ecrit` suffit tant qu'un écran n'a qu'une façon d'écrire. Les absences en
   * ont deux, qui ne vont pas aux mêmes rôles : `appeler` constate,
   * `justifier` décide du statut. Demander « peut-il écrire ici » rendrait
   * vrai pour la scolarité, qui justifie sans jamais faire l'appel — et vrai
   * pour le professeur, qui appelle sans jamais justifier.
   *
   * Elle existe pour que personne n'aille lire `session.ecrans` à la main :
   * c'est ainsi que le défaut de 0.02.2 s'est refait quatre fois.
   */
  peut: (ecran: string, action: string) => boolean;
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

  // **L'assistance corrige** (0.02.7, FOUNDATIONS décision 8) : une écriture
  // du SIS et du LMS en *voir comme* passe, et se trace au nom de l'admin
  // quand la garde la laisse passer (plus bas). Les traces de la route gardent
  // le nom de la personne regardée ; celle-ci les relie à qui a écrit.
  const assiste = estUneEcriture(request.method) ? await assistance(request.headers) : null;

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

  if (assiste) {
    await tracer({
      sujet: assiste.par,
      role: 'admin',
      genre: 'ecriture',
      objet: 'voir_comme',
      objetId: assiste.pour,
      detail: `${request.method} ${request.nextUrl.pathname} (${ecran}/${action})`
    });
  }

  return {
    ok: true,
    garde: {
      session: { ...session, roles: session.roles ?? [], ecrans },
      adresse: creds.username.trim().toLowerCase(),
      acces,
      ecrit: (cible: string) => peutEcrire(ecrans, cible, 'ecrire'),
      peut: (cible: string, quoi: string) => peutEcrire(ecrans, cible, quoi)
    }
  };
}

/**
 * **La garde d'une autre adresse** (0.23.1) — ce qu'elle peut, depuis ses
 * rôles dans le socle, assemblé comme celle de la session. Elle sert à
 * demander à la règle d'un module si **cette personne-là** lit un objet :
 * qui citer dans un fil. Elle n'ouvre rien : aucune route ne la reçoit
 * d'une requête.
 */
export async function gardeDe(adresse: string): Promise<Garde> {
  const connus = await rolesConnus();
  const roles = (await rolesDuSocle(adresse)).filter((r) => connus.has(r));
  const ecrans = await ecransPourRoles(roles);
  return {
    session: { ok: true, roles, ecrans },
    adresse: adresse.trim().toLowerCase(),
    acces: 'lecture',
    ecrit: (cible: string) => peutEcrire(ecrans, cible, 'ecrire'),
    peut: (cible: string, quoi: string) => peutEcrire(ecrans, cible, quoi)
  };
}
