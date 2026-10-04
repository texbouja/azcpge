/**
 * **Le TOTP des rôles qui administrent, pour Google** (0.15.2, B4 ; Sadik,
 * 4 oct.).
 *
 * Une entrée par Google contourne le TOTP : le greffon `twoFactor` de Better
 * Auth ne défie que l'entrée par mot de passe. Pour `admin`, `superStaff` et
 * `staff`, l'exigence se porte donc sur Google lui-même :
 *
 * - **lier Google** demande un TOTP posé ;
 * - **entrer par Google** demande ensuite le code, comme après un mot de
 *   passe — la session ne s'ouvre qu'à sa vérification ;
 * - **retirer le TOTP** se refuse tant que Google est lié.
 *
 * Les autres rôles n'ont aucune obligation. Le mécanisme de la session
 * suspendue est celui du greffon (`better-auth/dist/plugins/two-factor`) :
 * la session est retirée, un cookie signé `two_factor` porte l'attente, et
 * `/two-factor/verify-totp` ouvre la vraie session.
 */
import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api';
import { deleteSessionCookie } from 'better-auth/cookies';
import { generateRandomString } from 'better-auth/crypto';
import { lireLeChampRole } from '@/lib/identite/roles';

export const ROLES_A_SECOND_FACTEUR = new Set(['admin', 'superStaff', 'staff']);

/** Le compte porte-t-il un rôle qui administre ? Pur. */
export function exigeLeTotpPourGoogle(champRole: string | null | undefined): boolean {
  return lireLeChampRole(champRole).some((r) => ROLES_A_SECOND_FACTEUR.has(r));
}

/** La durée de l'attente du code : celle du greffon. */
const ATTENTE_S = 600;
/** Le nom du cookie d'attente, tel que le greffon le lit. */
const COOKIE_D_ATTENTE = 'two_factor';

type Utilisateur = { id: string; role?: string | null; twoFactorEnabled?: boolean | null };
/** Le contexte d'un crochet du socle (`lib/identite/auth.ts`). */
type Contexte = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0];

/**
 * **Avant** : lier Google, retirer le TOTP. Rend `undefined` quand la route
 * n'est pas concernée.
 */
export async function avantLeSecondFacteur(ctx: Contexte): Promise<void> {
  if (ctx.path !== '/link-social' && ctx.path !== '/two-factor/disable') return;
  const session = await getSessionFromCtx(ctx);
  const user = session?.user as Utilisateur | undefined;
  if (!user || !exigeLeTotpPourGoogle(user.role)) return;

  if (ctx.path === '/link-social') {
    const fournisseur = String((ctx.body as { provider?: string } | undefined)?.provider ?? '');
    if (fournisseur === 'google' && !user.twoFactorEnabled) throw new APIError('FORBIDDEN', { message: 'totp_requis' });
    return;
  }
  const comptes = await ctx.context.internalAdapter.findAccounts(user.id);
  if (comptes.some((c) => c.providerId === 'google')) throw new APIError('FORBIDDEN', { message: 'google_lie' });
}

/**
 * **Après** le retour de Google : un compte concerné n'entre pas sans son
 * code. Sans TOTP (Google lié avant la règle, ou rôle reçu ensuite), l'entrée
 * se refuse ; avec, elle attend le code.
 */
export async function apresLeRetourDeGoogle(ctx: Contexte): Promise<void> {
  if (ctx.path !== '/callback/:id') return;
  const nouvelle = ctx.context.newSession;
  const user = nouvelle?.user as Utilisateur | undefined;
  if (!nouvelle || !user || !exigeLeTotpPourGoogle(user.role)) return;

  deleteSessionCookie(ctx, true);
  await ctx.context.internalAdapter.deleteSession(nouvelle.session.token);
  ctx.context.setNewSession(null);

  if (!user.twoFactorEnabled) throw ctx.redirect('/fr/login?socle=retour&error=totp_requis');

  const identifiant = `2fa-${generateRandomString(20)}`;
  const expireLe = new Date(Date.now() + ATTENTE_S * 1000);
  await ctx.context.internalAdapter.createVerificationValue({ value: user.id, identifier: identifiant, expiresAt: expireLe });
  await ctx.context.internalAdapter.createVerificationValue({ value: '0', identifier: `2fa-attempts-${identifiant}`, expiresAt: expireLe });
  const cookie = ctx.context.createAuthCookie(COOKIE_D_ATTENTE, { maxAge: ATTENTE_S });
  await ctx.setSignedCookie(cookie.name, identifiant, ctx.context.secret, cookie.attributes);
  throw ctx.redirect('/fr/login?socle=totp');
}
