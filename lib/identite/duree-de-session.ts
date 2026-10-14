/**
 * **La durée d'une session du socle** (chantier 0.15.1, lot 5 ; 0.15.5) :
 *
 * - **le poste partagé, par défaut** : sans *Rester connecté*, le cookie meurt
 *   avec le navigateur ;
 * - **Rester connecté** : trente jours, renouvelés à l'usage par Better Auth.
 *
 * **Aucune échéance d'inactivité** (Sadik, 14 oct. 2026) : les trente minutes
 * de 0.15.1 fermaient la session d'une fenêtre laissée ouverte, qui ne le
 * savait pas — elle restait sans jeton, sans écran de connexion, et chaque
 * module se disait indisponible. Elles causaient plus de pannes qu'elles ne
 * protégeaient.
 *
 * Better Auth sait le premier cas pour la connexion par mot de passe
 * (`rememberMe: false` : cookie de session, jamais renouvelé), pas pour les
 * clés d'accès. Le client dit donc son choix par un en-tête
 * (`x-rester-connecte`) à chaque connexion ; ce greffon l'applique après
 * coup, quelle que soit la voie.
 */
import type { BetterAuthPlugin } from 'better-auth';
import { createAuthMiddleware } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';

/** *Rester connecté*. */
export const DUREE_RESTER_CONNECTE_S = 30 * 24 * 3600;

/** Les voies qui ouvrent une session. */
const CONNEXIONS = new Set(['/sign-in/email', '/two-factor/verify-totp', '/two-factor/verify-backup-code', '/passkey/verify-authentication']);

/** L'en-tête vaut `0` pour un poste partagé. Pur. */
export const postePartage = (entete: string | null | undefined) => entete === '0';

export function dureeDeSession(): BetterAuthPlugin {
  return {
    id: 'duree-de-session',
    hooks: {
      after: [
        {
          matcher: (ctx) => CONNEXIONS.has(ctx.path ?? ''),
          handler: createAuthMiddleware(async (ctx) => {
            const nouvelle = ctx.context.newSession;
            if (!nouvelle || !postePartage(ctx.headers?.get('x-rester-connecte'))) return;
            // Un cookie de session, qui meurt avec le navigateur.
            await setSessionCookie(ctx, nouvelle, true);
          })
        }
      ]
    }
  };
}
