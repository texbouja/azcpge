/**
 * **Le jeton que le socle signe pour Stalwart** (chantier 0.15).
 *
 * Le socle est l'émetteur : il n'a pas besoin du parcours OAuth pour parler à
 * Stalwart au nom de qui agit. Il signe un JWT court, à l'audience
 * `stalwart`, par les clés que publie son point `/jwks` ; Stalwart le vérifie
 * hors ligne (`Directory` Oidc : `requireAudience`, `requireScopes`).
 *
 * Deux règles tirées du Stalwart jetable (plan, § 7.4) :
 * - **jamais de jeton pour un compte que l'inscription n'a pas créé** : un
 *   porteur inconnu se verrait créer une boîte ;
 * - **pas de revendication `name`** : elle réécrirait le nom complet du compte
 *   à chaque jeton. Le nom vient de l'annuaire du SIS.
 */
import { identite } from '@/lib/identite/auth';
import { AUDIENCE_STALWART } from '@/lib/identite/mode';

/** Durée de vie d'un jeton, en secondes. Le client le renouvelle avant. */
export const DUREE_DU_JETON = 15 * 60;

export interface JetonStalwart {
  jeton: string;
  expireDans: number;
  adresse: string;
  /** Une session « voir comme » (0.16) : ce jeton ne quitte pas le socle. */
  regarde?: boolean;
}

/**
 * **Le jeton que reçoit le navigateur d'une session « voir comme »** (0.16) :
 * opaque, Stalwart le refuse. Le relais le reconnaît et signe lui-même le
 * vrai jeton, qui ne quitte jamais le socle.
 */
export const PREFIXE_VOIR_COMME = 'voir-comme.';
export const estUnJetonVoirComme = (autorisation: string | null) => !!autorisation?.startsWith(`Bearer ${PREFIXE_VOIR_COMME}`);

/** Le jeton de qui porte la session de ces en-têtes, ou `null` sans session. */
export async function jetonPourStalwart(headers: Headers): Promise<JetonStalwart | null> {
  const auth = identite();
  const session = await auth.api.getSession({ headers });
  if (!session?.user?.email) return null;
  // La copie des rôles suit le jeton (lot 10) : un rôle changé depuis la
  // dernière copie l'est dans Stalwart avant que ce jeton n'y serve. Elle ne
  // fait jamais échouer la connexion. Import paresseux : la copie signe aussi.
  const { copierLesRolesSansBloquer } = await import('@/lib/identite/copie-des-roles');
  await copierLesRolesSansBloquer(session.user.email);
  const jeton = await jetonAuNomDe(session.user.email, session.user.id);
  return (session.session as { impersonatedBy?: string | null }).impersonatedBy ? { ...jeton, regarde: true } : jeton;
}

/**
 * Le jeton au nom d'une adresse du centre. Sert la session (ci-dessus) et les
 * tâches du socle, qui agissent au nom de `sisadmin@` (FOUNDATIONS.md).
 */
export async function jetonAuNomDe(adresse: string, sujet: string): Promise<JetonStalwart> {
  const { token } = await identite().api.signJWT({
    body: {
      payload: {
        sub: sujet,
        aud: AUDIENCE_STALWART,
        scope: 'openid email',
        preferred_username: adresse,
        email: adresse,
        exp: Math.floor(Date.now() / 1000) + DUREE_DU_JETON,
      },
    },
  });
  return { jeton: token, expireDans: DUREE_DU_JETON, adresse };
}
