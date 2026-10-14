/**
 * **L'identité du centre, tenue par le socle** (chantier 0.15).
 *
 * Better Auth, dans le fork, sur la base du SIS (schéma `identite`). Le socle
 * atteste — mot de passe, TOTP, clé d'accès, compte Google lié — et il est le
 * fournisseur OIDC du centre : Stalwart et Overleaf sont ses clients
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
import { admin, jwt, twoFactor } from 'better-auth/plugins';
import { passkey } from '@better-auth/passkey';
import { oauthProvider } from '@better-auth/oauth-provider';
import { nextCookies } from 'better-auth/next-js';
import { APIError, createAuthMiddleware, getSessionFromCtx, isAPIError } from 'better-auth/api';
import { estBannie, estFreine, noterUnEchec, noterUnEchecDuCompte, ROUTES_D_ENTREE } from '@/lib/identite/bannissement';
import { baseSis } from '@/db/client';
import * as schema from '@/db/schema/identite';
import { CHEMIN_IDENTITE, urlDuSocle } from '@/lib/identite/mode';
import { rolesDuSocle } from '@/lib/identite/roles';
import { compteAdmis, estDeDemonstration, sessionAdmise, voirComme } from '@/lib/identite/voir-comme';
import { and, eq } from 'drizzle-orm';
import { dureeDeSession, DUREE_RESTER_CONNECTE_S } from '@/lib/identite/duree-de-session';
import { apresLeRetourDeGoogle, avantLeSecondFacteur } from '@/lib/identite/second-facteur';
import { noterLArrivee } from '@/lib/sis/arrivee';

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
    // **La durée de session** (0.15.1, 0.15.5) : *Rester connecté*, trente
    // jours ; sinon le poste partagé, qui meurt avec le navigateur (`dureeDeSession`).
    session: { expiresIn: DUREE_RESTER_CONNECTE_S },
    // Un mot de passe posé par invitation ferme les sessions ouvertes avant lui.
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 10,
      revokeSessionsOnPasswordReset: true,
      // **Le mot de passe oublié** (0.15.3) : le lien part à l'adresse
      // personnelle, depuis le compte des tâches. Sans attendre l'envoi : le
      // temps de réponse ne dit pas si l'adresse existe.
      resetPasswordTokenExpiresIn: 3600,
      sendResetPassword: async ({ user, url, token }) => {
        const { envoyerLeLienDOubli } = await import('@/lib/identite/oubli');
        void envoyerLeLienDOubli(user, token, url);
      },
    },
    socialProviders: google,
    account: {
      accountLinking: {
        enabled: true,
        // Lier par l'adresse est exclu : seul un geste de la personne connectée lie.
        disableImplicitLinking: true,
        allowDifferentEmails: true,
      },
    },
    // **L'arrivée d'une personne** (0.18) : sa première façon d'entrer — le
    // mot de passe choisi par l'invitation, ou Google lié — va au journal.
    databaseHooks: {
      account: {
        create: {
          // Les comptes de démonstration n'entrent que par *Voir comme* (0.22.3).
          before: async (compte) => ((await compteAdmis(compte, lireLUtilisateur)) ? undefined : false),
          after: async (compte) => noterLArrivee(compte.userId)
        }
      },
      session: {
        create: { before: async (session) => ((await sessionAdmise(session, lireLUtilisateur)) ? undefined : false) }
      },
    },
    // L'adresse du client : celle que nginx pose lui-même (`X-Real-IP`), pas
    // `X-Forwarded-For`, auquel un client ajoute ce qu'il veut en tête.
    advanced: { ipAddress: { ipAddressHeaders: ['x-real-ip'] } },
    // Un établissement sort souvent par une seule adresse : trois connexions en
    // dix secondes, le défaut, fermeraient la porte à une classe entière.
    rateLimit: {
      enabled: true,
      // En base : un redémarrage du socle ne remet pas les compteurs à zéro (lot 12).
      storage: 'database',
      customRules: { '/sign-in/email': { window: 60, max: 30 }, '/two-factor/verify-totp': { window: 60, max: 30 }, '/request-password-reset': { window: 3600, max: 10 } },
    },
    // **Les clients réservés à un rôle** (`IDENTITE_CLIENTS_RESERVES`,
    // `client_id:role,…`) : Overleaf aux seuls `tutor` (plan, § 7). Le rôle se
    // lit dans le socle, comme le SIS le lit.
    hooks: {
      // **Le bannissement par adresse** (lot 12) : une adresse bannie ne
      // s'essaie plus à entrer ; chaque échec d'entrée se compte.
      after: createAuthMiddleware(async (ctx) => {
        // Le TOTP des rôles qui administrent, au retour de Google (0.15.2, B4).
        await apresLeRetourDeGoogle(ctx);
        if (!ROUTES_D_ENTREE.has(ctx.path)) return;
        const rendu = ctx.context.returned;
        if (!isAPIError(rendu) || (rendu as APIError).statusCode === 403) return;
        // Par compte, de toutes adresses (0.15.2) : l'attaque répartie.
        const email = (ctx.body as { email?: unknown } | undefined)?.email;
        if (ctx.path === '/sign-in/email' && typeof email === 'string' && email) await noterUnEchecDuCompte(email);
        const adresse = ctx.headers?.get('x-real-ip');
        if (adresse) await noterUnEchec(adresse);
      }),
      before: createAuthMiddleware(async (ctx) => {
        // Lier Google, retirer le TOTP : la règle des rôles qui administrent (0.15.2, B4).
        await avantLeSecondFacteur(ctx);
        // Une adresse de démonstration ne se nomme à aucune porte — connexion,
        // lien, réinitialisation : elle n'entre que par *Voir comme* (0.22.3).
        const nommee = (ctx.body as { email?: unknown } | undefined)?.email;
        if (typeof nommee === 'string' && estDeDemonstration(nommee.trim())) throw new APIError('FORBIDDEN', { message: 'demonstration' });
        if (ROUTES_D_ENTREE.has(ctx.path)) {
          const adresse = ctx.headers?.get('x-real-ip');
          if (adresse && (await estBannie(adresse))) throw new APIError('FORBIDDEN', { message: 'adresse_bannie' });
          const email = (ctx.body as { email?: unknown } | undefined)?.email;
          if (ctx.path === '/sign-in/email' && typeof email === 'string' && (await estFreine(email))) {
            throw new APIError('FORBIDDEN', { message: 'compte_freine' });
          }
          return;
        }
        if (ctx.path !== '/oauth2/authorize') return;
        // **Voir comme** (0.16) : on ne se connecte pas ailleurs au nom de qui l'on regarde.
        const enVue = await getSessionFromCtx(ctx).catch(() => null);
        if ((enVue?.session as { impersonatedBy?: string | null } | undefined)?.impersonatedBy) throw new APIError('FORBIDDEN', { message: 'voir_comme' });
        const role = clientsReserves().get(String(ctx.query?.client_id ?? ''));
        if (!role) return;
        const session = await getSessionFromCtx(ctx);
        if (!session) return; // pas encore connecté : la page de connexion d'abord
        // Le rôle, ou un accès accordé (0.07.1) : l'élève à qui sisadmin@ a ouvert Overleaf.
        const clientId = String(ctx.query?.client_id ?? '');
        if (!(await porteLeRole(session.user.email, role)) && !(await estAccorde(clientId, session.user.email))) {
          throw new APIError('FORBIDDEN', { message: 'role_requis' });
        }
      }),
    },
    // L'usurpation de Better Auth reste fermée : *voir comme* passe par nos
    // propres contrôles — l'accord de la personne, la trace, ni courrier ni
    // fichiers (FOUNDATIONS, décision 8 ; `lib/identite/voir-comme.ts`).
    disabledPaths: ['/token', '/admin/impersonate-user', '/admin/stop-impersonating'],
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
      oauthProvider({
        loginPage: '/fr/login',
        consentPage: '/fr/login',
        // Sans cette règle, tout compte connecté pourrait enregistrer un client
        // OAuth. Seuls les administrateurs de l'identité le peuvent
        // (`IDENTITE_ADMINS`), par `scripts/identite-poser-client.ts`.
        clientPrivileges: ({ user }) => !!user?.email && adminsDeLIdentite().has(user.email.toLowerCase()),
      }),
      // **Les rôles du centre** (lot 9, plan § 6) : le champ `role` du compte,
      // un ou plusieurs noms séparés par des virgules. `admin` (sisadmin@) est
      // aussi l'administrateur de l'identité.
      admin({ defaultRole: 'aucun', adminRoles: ['admin'] }),
      // **Voir comme** (0.16) : la démonstration et l'assistance, par nos
      // propres contrôles — la route d'impersonation de Better Auth reste fermée.
      dureeDeSession(),
      voirComme({ accordOuvert: (adresse) => import('@/lib/identite/assistance').then((m) => m.accordOuvert(adresse)) }),
      nextCookies(),
    ],
  });
}

/** `IDENTITE_ADMINS=sisadmin@…,…` — qui enregistre les clients OIDC. */
function adminsDeLIdentite(): Set<string> {
  return new Set((process.env.IDENTITE_ADMINS ?? '').split(',').map((a) => a.trim().toLowerCase()).filter(Boolean));
}

/** `IDENTITE_CLIENTS_RESERVES=<client_id>:tutor` — un client, le rôle qu'il exige. */
function clientsReserves(): Map<string, string> {
  return new Map(
    (process.env.IDENTITE_CLIENTS_RESERVES ?? '')
      .split(',')
      .map((paire) => paire.trim().split(':'))
      .filter((p): p is [string, string] => p.length === 2 && !!p[0] && !!p[1]),
  );
}

async function estAccorde(clientId: string, adresse: string): Promise<boolean> {
  const { accesAccordes } = schema;
  const [ligne] = await baseSis()
    .select({ adresse: accesAccordes.adresse })
    .from(accesAccordes)
    .where(and(eq(accesAccordes.clientId, clientId), eq(accesAccordes.adresse, adresse.trim().toLowerCase())))
    .limit(1)
    .catch(() => []);
  return !!ligne;
}

async function porteLeRole(adresse: string, role: string): Promise<boolean> {
  return (await rolesDuSocle(adresse).catch((): string[] => [])).some((r) => r === role);
}

type Identite = ReturnType<typeof construire>;
let instance: Identite | undefined;

/** L'instance Better Auth du socle. Jette si l'identité du socle n'est pas déclarée. */

/** Un compte, lu par son identifiant : ce que les gardes de la démonstration regardent. */
async function lireLUtilisateur(id: string): Promise<{ email: string; role: string | null } | null> {
  const [u] = await baseSis().select({ email: schema.user.email, role: schema.user.role }).from(schema.user).where(eq(schema.user.id, id)).limit(1);
  return u ?? null;
}

export function identite(): Identite {
  if (!instance) instance = construire();
  return instance;
}
