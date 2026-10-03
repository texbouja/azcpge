/**
 * **La durée d'une session du socle** (chantier 0.15.1, lot 5) — celle de
 * Bulwark, rétablie (Sadik, 3 oct.) :
 *
 * - **le poste partagé, par défaut** : sans *Rester connecté*, le cookie meurt
 *   avec le navigateur, et **trente minutes d'inactivité** ferment la session
 *   au serveur. Le battement du client (un geste réel, toutes les cinq
 *   minutes au plus) la repousse ;
 * - **Rester connecté** : trente jours, renouvelés à l'usage par Better Auth.
 *
 * Better Auth sait le premier cas pour la connexion par mot de passe
 * (`rememberMe: false` : cookie de session, jamais renouvelé), pas pour les
 * clés d'accès. Le client dit donc son choix par un en-tête
 * (`x-rester-connecte`) à chaque connexion ; ce greffon l'applique après
 * coup, quelle que soit la voie, et ramène l'échéance à trente minutes.
 */
import type { BetterAuthPlugin } from 'better-auth';
import { createAuthEndpoint, createAuthMiddleware, getSessionFromCtx, APIError } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import { sessionGardee } from '@/lib/identite/voir-comme';

/** L'inactivité qui ferme une session de poste partagé — celle de Bulwark. */
export const INACTIVITE_MS = 30 * 60 * 1000;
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
            // Un cookie de session, que Better Auth ne renouvelle pas…
            await setSessionCookie(ctx, nouvelle, true);
            // … et une échéance à trente minutes, que le battement repousse.
            await ctx.context.internalAdapter.updateSession(nouvelle.session.token, { expiresAt: new Date(Date.now() + INACTIVITE_MS) });
          })
        }
      ]
    },
    endpoints: {
      activiteDeSession: createAuthEndpoint('/activite', { method: 'POST', requireHeaders: true }, async (ctx) => {
        const session = await getSessionFromCtx(ctx);
        if (!session) throw APIError.fromStatus('UNAUTHORIZED');
        // Seul le poste partagé a une échéance d'inactivité. Pendant « voir comme », c'est la session gardée de qui regarde qui
        // doit vivre : la session regardée a sa propre échéance.
        if ((session.session as { impersonatedBy?: string | null }).impersonatedBy) {
          const gardee = await sessionGardee(ctx as unknown as Parameters<typeof sessionGardee>[0]);
          if (gardee?.partage) await ctx.context.internalAdapter.updateSession(gardee.jeton, { expiresAt: new Date(Date.now() + INACTIVITE_MS) });
          return ctx.json({ ok: true });
        }
        const partage = await ctx.getSignedCookie(ctx.context.authCookies.dontRememberToken.name, ctx.context.secret);
        if (!partage) return ctx.json({ ok: true });
        await ctx.context.internalAdapter.updateSession(session.session.token, { expiresAt: new Date(Date.now() + INACTIVITE_MS) });
        return ctx.json({ ok: true });
      })
    }
  };
}
