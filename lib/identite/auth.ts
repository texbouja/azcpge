/**
 * **L'identité du centre, tenue par le socle** (chantier 0.15).
 *
 * Better Auth, dans le fork, sur la base du SIS (schéma `identite`). Le socle
 * atteste — mot de passe, TOTP, clé d'accès, compte Google lié — et il est le
 * fournisseur OIDC du centre : Stalwart et l'atelier sont ses clients
 * (`FOUNDATIONS.md`, § L'hôte et l'identité).
 *
 * - **aucune inscription** : les comptes naissent de l'inscription au SIS,
 *   jamais d'un formulaire ni d'une première connexion Google ;
 * - **un compte Google se lie**, depuis les réglages ou l'invitation — jamais
 *   par l'adresse, qu'un compte Google ne partage pas avec le centre ;
 * - **la télémétrie embarquée est coupée.**
 *
 * Posé paresseusement, comme la base : un socle encore sur l'identification
 * Stalwart (`IDENTITE` absente) ne la construit jamais.
 */
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { jwt, twoFactor } from 'better-auth/plugins';
import { passkey } from '@better-auth/passkey';
import { oauthProvider } from '@better-auth/oauth-provider';
import { nextCookies } from 'better-auth/next-js';
import { baseSis } from '@/db/client';
import * as schema from '@/db/schema/identite';
import { CHEMIN_IDENTITE, urlDuSocle } from '@/lib/identite/mode';

function construire() {
  const url = urlDuSocle();
  const hote = new URL(url).hostname;
  const google =
    process.env.IDENTITE_GOOGLE_ID && process.env.IDENTITE_GOOGLE_SECRET
      ? {
          google: {
            clientId: process.env.IDENTITE_GOOGLE_ID,
            clientSecret: process.env.IDENTITE_GOOGLE_SECRET,
            // Google ne crée jamais un compte : il se lie à un compte existant.
            disableSignUp: true,
            disableImplicitSignUp: true,
          },
        }
      : undefined;

  return betterAuth({
    appName: 'AZcpge',
    baseURL: url,
    basePath: CHEMIN_IDENTITE,
    secret: process.env.IDENTITE_SECRET,
    database: drizzleAdapter(baseSis(), { provider: 'pg', schema }),
    telemetry: { enabled: false },
    // Un mot de passe posé par invitation ferme les sessions ouvertes avant lui.
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 10, revokeSessionsOnPasswordReset: true },
    socialProviders: google,
    account: {
      accountLinking: {
        enabled: true,
        // Lier par l'adresse est exclu : seul un geste de la personne connectée lie.
        disableImplicitLinking: true,
        allowDifferentEmails: true,
      },
    },
    // L'adresse du client : celle que nginx pose lui-même (`X-Real-IP`), pas
    // `X-Forwarded-For`, auquel un client ajoute ce qu'il veut en tête.
    advanced: { ipAddress: { ipAddressHeaders: ['x-real-ip'] } },
    // Un établissement sort souvent par une seule adresse : trois connexions en
    // dix secondes, le défaut, fermeraient la porte à une classe entière.
    rateLimit: {
      enabled: true,
      customRules: { '/sign-in/email': { window: 60, max: 30 }, '/two-factor/verify-totp': { window: 60, max: 30 } },
    },
    disabledPaths: ['/token'],
    plugins: [
      // RS256 : l'algorithme que l'annuaire OIDC de Stalwart a vérifié sur le
      // jetable (plan, § 7.4) ; EdDSA, le défaut de Better Auth, n'y a pas été éprouvé.
      // L'émetteur porte le chemin : le `iss` des jetons doit valoir l'`issuer`
      // de la découverte, que Stalwart lit à `issuerUrl`.
      jwt({
        jwks: { keyPairConfig: { alg: 'RS256', modulusLength: 2048 } },
        jwt: { issuer: `${url}${CHEMIN_IDENTITE}` },
        disableSettingJwtHeader: true,
      }),
      twoFactor({ issuer: 'AZcpge' }),
      passkey({ rpID: hote, rpName: 'AZcpge', origin: url }),
      oauthProvider({ loginPage: '/fr/login', consentPage: '/fr/login' }),
      nextCookies(),
    ],
  });
}

type Identite = ReturnType<typeof construire>;
let instance: Identite | undefined;

/** L'instance Better Auth du socle. Jette si l'identité du socle n'est pas déclarée. */
export function identite(): Identite {
  if (!instance) instance = construire();
  return instance;
}
