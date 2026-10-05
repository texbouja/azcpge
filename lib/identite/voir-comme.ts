/**
 * **Voir comme** (chantier 0.16) — un greffon Better Auth à nous.
 *
 * Il pose, pour qui regarde, une session au nom d'un autre compte, comme le
 * fait `impersonateUser` du greffon `admin` (lu au lot 1) : la session de la
 * cible marquée `impersonatedBy`, bornée, sans « se souvenir » ; la session
 * de qui regarde gardée, signée, dans le cookie `admin_session` ; *sortir*
 * la lui rend. Mais **les contrôles sont les nôtres**, et la route de
 * Better Auth reste fermée (`disabledPaths`) :
 *
 * - **la démonstration** — un des comptes de démonstration, au
 *   superStaff et à l'admin, sans formalité ;
 * - **l'assistance** (lot 7) — un vrai compte, à l'admin seul, tant que la
 *   personne en a ouvert l'accès, et jusqu'à son échéance.
 *
 * On ne regarde pas depuis une session qui regarde déjà.
 */
import type { BetterAuthPlugin } from 'better-auth';
import { createAuthEndpoint, getSessionFromCtx, APIError } from 'better-auth/api';
import { deleteSessionCookie, expireCookie, setSessionCookie } from 'better-auth/cookies';
import * as z from 'zod';
import { lireLeChampRole } from '@/lib/identite/roles';
import { tracer } from '@/lib/sis/trace';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { baseSis } from '@/db/client';

/** Les comptes de démonstration (lot 3), par ce qu'ils montrent. */
export const DEMONSTRATION = {
  eleve: 'demo.eleve@mpstar.ma',
  prof: 'demo.prof@mpstar.ma',
  colleur: 'demo.colleur@mpstar.ma',
  /** La scolarité (0.22.3) : les écrans du staff, sur la classe DÉMO. */
  scolarite: 'demo.scolarite@mpstar.ma'
} as const;
export type VueDeDemonstration = keyof typeof DEMONSTRATION;

const ADRESSES_DE_DEMONSTRATION = new Set<string>(Object.values(DEMONSTRATION));
export const estDeDemonstration = (adresse: string | null | undefined) => !!adresse && ADRESSES_DE_DEMONSTRATION.has(adresse.toLowerCase());

/**
 * **La seule porte des comptes de démonstration** (0.22.3, Sadik, 5 oct.) :
 * *Voir comme*, depuis un compte qui peut démontrer. Ni mot de passe, ni clé
 * d'accès, ni Google, ni lien : aucune session ne s'ouvre à leur nom sans
 * être marquée par qui regarde, et ce regard doit venir d'un superStaff ou
 * d'un admin. Tenu là où toute session naît (`databaseHooks`), pour que
 * chaque chemin d'entrée, présent ou à venir, y passe.
 */
export async function sessionAdmise(
  session: { userId: string; impersonatedBy?: string | null },
  lire: (id: string) => Promise<{ email: string; role?: string | null } | null>
): Promise<boolean> {
  const cible = await lire(session.userId);
  if (!cible || !estDeDemonstration(cible.email)) return true;
  if (!session.impersonatedBy) return false;
  const regarde = await lire(session.impersonatedBy);
  return !!regarde && !estDeDemonstration(regarde.email) && peutDemontrer(lireLeChampRole(regarde.role ?? null));
}

/** Un compte de démonstration n'a aucun moyen d'entrer à lui : ni mot de passe, ni fournisseur. */
export async function compteAdmis(compte: { userId: string }, lire: (id: string) => Promise<{ email: string } | null>): Promise<boolean> {
  const titulaire = await lire(compte.userId);
  return !titulaire || !estDeDemonstration(titulaire.email);
}

/** La démonstration dure une heure ; *reposer* la remet d'aplomb. */
const DUREE_DEMONSTRATION = 3600;

/** Qui peut entrer dans la démonstration. */
const peutDemontrer = (roles: string[]) => roles.includes('superStaff') || roles.includes('admin');

/**
 * L'accès d'assistance ouvert par une personne, s'il court encore (lot 6).
 * Rendu par `assistance.ts` ; nul tant que l'accord n'existe pas.
 */
export type AccordOuvert = (adresse: string) => Promise<{ echeance: Date } | null>;

/** Un instant, en heure murale du centre : l'écran n'a pas de fuseau. */
async function muralDuCentre(instant: Date): Promise<string> {
  const { fuseau } = await lireLaConfiguration(baseSis());
  return heureMuraleDuCentre(instant, fuseau);
}

/**
 * **La session de qui regarde**, gardée dans `admin_session` : son jeton, et
 * si c'est un poste partagé (0.15.1). Le battement d'activité la tient en
 * vie pendant la démonstration ou l'assistance ; sans lui, trente minutes
 * passées dans une autre session la fermaient, et *Terminer* n'avait plus
 * rien à rendre.
 */
export async function sessionGardee(ctx: { context: { createAuthCookie: (n: string) => { name: string }; secret: string }; getSignedCookie: (n: string, s: string) => Promise<string | null | false> }) {
  const cookie = await ctx.getSignedCookie(ctx.context.createAuthCookie('admin_session').name, ctx.context.secret);
  if (!cookie) return null;
  const [jeton, partage] = cookie.split(':');
  return jeton ? { jeton, partage: partage === '1' } : null;
}

export function voirComme(options: { accordOuvert?: AccordOuvert } = {}): BetterAuthPlugin {
  return {
    id: 'voir-comme',
    endpoints: {
      etatVoirComme: createAuthEndpoint('/voir-comme/etat', { method: 'GET', requireHeaders: true }, async (ctx) => {
        const session = await getSessionFromCtx(ctx);
        if (!session) throw APIError.fromStatus('UNAUTHORIZED');
        const regardePar = (session.session as { impersonatedBy?: string | null }).impersonatedBy;
        if (regardePar) {
          return ctx.json({
            regarde: {
              adresse: session.user.email,
              nom: session.user.name,
              demonstration: estDeDemonstration(session.user.email),
              finLe: session.session.expiresAt
            },
            offres: []
          });
        }
        const roles = lireLeChampRole((session.user as { role?: string | null }).role);
        return ctx.json({ regarde: null, offres: peutDemontrer(roles) ? (Object.keys(DEMONSTRATION) as VueDeDemonstration[]) : [], assistance: roles.includes('admin') });
      }),

      entrerVoirComme: createAuthEndpoint(
        '/voir-comme/entrer',
        { method: 'POST', requireHeaders: true, body: z.object({ demonstration: z.enum(['eleve', 'prof', 'colleur', 'scolarite']).optional(), adresse: z.string().optional() }) },
        async (ctx) => {
          const session = await getSessionFromCtx(ctx);
          if (!session) throw APIError.fromStatus('UNAUTHORIZED');
          if ((session.session as { impersonatedBy?: string | null }).impersonatedBy) throw APIError.fromStatus('FORBIDDEN', { message: 'deja_en_vue' });
          const roles = lireLeChampRole((session.user as { role?: string | null }).role);

          let adresse: string;
          let echeance: Date;
          if (ctx.body.demonstration) {
            if (!peutDemontrer(roles)) throw APIError.fromStatus('FORBIDDEN', { message: 'role_requis' });
            adresse = DEMONSTRATION[ctx.body.demonstration];
            echeance = new Date(Date.now() + DUREE_DEMONSTRATION * 1000);
          } else if (ctx.body.adresse) {
            // L'assistance : l'admin seul, et l'accord de la personne.
            if (!roles.includes('admin')) throw APIError.fromStatus('FORBIDDEN', { message: 'role_requis' });
            adresse = ctx.body.adresse.trim().toLowerCase();
            if (estDeDemonstration(adresse)) throw APIError.fromStatus('BAD_REQUEST', { message: 'demonstration' });
            const accord = options.accordOuvert ? await options.accordOuvert(adresse) : null;
            if (!accord) throw APIError.fromStatus('FORBIDDEN', { message: 'accord_absent' });
            echeance = accord.echeance;
          } else {
            throw APIError.fromStatus('BAD_REQUEST');
          }

          const cible = await ctx.context.internalAdapter.findUserByEmail(adresse);
          if (!cible) throw APIError.fromStatus('NOT_FOUND', { message: 'compte_absent' });
          if (cible.user.id === session.user.id) throw APIError.fromStatus('BAD_REQUEST');
          // On ne regarde jamais un administrateur.
          if (lireLeChampRole((cible.user as { role?: string | null }).role).includes('admin')) throw APIError.fromStatus('FORBIDDEN', { message: 'cible_admin' });

          const nouvelle = await ctx.context.internalAdapter.createSession(cible.user.id, true, { impersonatedBy: session.user.id, expiresAt: echeance }, true);
          if (!nouvelle) throw APIError.fromStatus('INTERNAL_SERVER_ERROR');
          deleteSessionCookie(ctx);
          // La session de qui regarde, gardée avec son genre : un poste partagé
          // le reste au retour, et le battement la tient en vie pendant ce temps.
          const garde = ctx.context.createAuthCookie('admin_session');
          const partage = await ctx.getSignedCookie(ctx.context.authCookies.dontRememberToken.name, ctx.context.secret);
          await ctx.setSignedCookie(garde.name, `${session.session.token}:${partage ? '1' : ''}`, ctx.context.secret, ctx.context.authCookies.sessionToken.attributes);
          await setSessionCookie(ctx, { session: nouvelle, user: cible.user }, true);

          await tracer({
            sujet: session.user.email,
            role: roles[0] ?? 'inconnu',
            genre: 'consultation',
            objet: estDeDemonstration(adresse) ? 'voir_comme_demonstration' : 'voir_comme_assistance',
            objetId: adresse,
            detail: `ouverte jusqu'au ${echeance.toISOString()}`
          });
          return ctx.json({ adresse, finLe: echeance });
        }
      ),

      // L'accord d'une personne, vu par l'admin — la fiche n'offre *Voir comme*
      // que tant qu'il court (lot 7). Au-delà, rien : `echeance` nulle.
      accordVoirComme: createAuthEndpoint('/voir-comme/accord', { method: 'GET', requireHeaders: true, query: z.object({ adresse: z.string() }) }, async (ctx) => {
        const session = await getSessionFromCtx(ctx);
        if (!session) throw APIError.fromStatus('UNAUTHORIZED');
        const roles = lireLeChampRole((session.user as { role?: string | null }).role);
        if (!roles.includes('admin') || (session.session as { impersonatedBy?: string | null }).impersonatedBy) return ctx.json({ echeance: null });
        const accord = options.accordOuvert ? await options.accordOuvert(ctx.query.adresse.trim().toLowerCase()) : null;
        return ctx.json({ echeance: accord ? await muralDuCentre(accord.echeance) : null });
      }),

      // **Ce que la personne en voit** (lot 8) : les sessions ouvertes sur son
      // compte — quand, par qui. *Ma fiche* les garde.
      historiqueAssistance: createAuthEndpoint('/assistance/historique', { method: 'GET', requireHeaders: true }, async (ctx) => {
        const session = await getSessionFromCtx(ctx);
        if (!session) throw APIError.fromStatus('UNAUTHORIZED');
        const { traces, personnes } = await import('@/db/schema');
        const { and, desc, eq, inArray } = await import('drizzle-orm');
        const base = baseSis();
        const lignes = await base
          .select({ quand: traces.quand, sujet: traces.sujetId, detail: traces.detail })
          .from(traces)
          .where(and(eq(traces.objet, 'voir_comme_assistance'), eq(traces.objetId, session.user.email.toLowerCase())))
          .orderBy(desc(traces.quand))
          .limit(30);
        const adresses = [...new Set(lignes.map((l) => l.sujet).filter((s): s is string => !!s))];
        const noms = new Map(
          adresses.length
            ? (await base.select({ email: personnes.email, prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(inArray(personnes.email, adresses))).map((p) => [p.email, `${p.prenom} ${p.nom}`])
            : []
        );
        const { fuseau } = await lireLaConfiguration(base);
        return ctx.json({
          sessions: lignes.map((l) => ({
            quand: l.quand ? heureMuraleDuCentre(new Date(l.quand), fuseau) : null,
            par: (l.sujet && noms.get(l.sujet)) ?? l.sujet,
            fermee: l.detail === 'fermée'
          }))
        });
      }),

      // **L'accord d'assistance** (lot 6) : la personne l'ouvre et le retire
      // elle-même. Une session « voir comme » n'y touche pas — l'admin ne se
      // prolonge pas l'accès qu'on lui a donné.
      etatAssistance: createAuthEndpoint('/assistance/etat', { method: 'GET', requireHeaders: true }, async (ctx) => {
        const session = await getSessionFromCtx(ctx);
        if (!session) throw APIError.fromStatus('UNAUTHORIZED');
        if ((session.session as { impersonatedBy?: string | null }).impersonatedBy || estDeDemonstration(session.user.email)) return ctx.json({ possible: false, echeance: null });
        const { accordDe } = await import('@/lib/identite/assistance');
        const accord = await accordDe(session.user.id);
        return ctx.json({ possible: true, echeance: accord ? await muralDuCentre(accord.echeance) : null });
      }),

      ouvrirAssistance: createAuthEndpoint('/assistance/ouvrir', { method: 'POST', requireHeaders: true, body: z.object({ heures: z.number() }) }, async (ctx) => {
        const session = await getSessionFromCtx(ctx);
        if (!session) throw APIError.fromStatus('UNAUTHORIZED');
        if ((session.session as { impersonatedBy?: string | null }).impersonatedBy || estDeDemonstration(session.user.email)) throw APIError.fromStatus('FORBIDDEN');
        const { ouvrirLAccord } = await import('@/lib/identite/assistance');
        const { echeance } = await ouvrirLAccord(session.user.id, ctx.body.heures);
        await tracer({ sujet: session.user.email, role: 'compte', genre: 'ecriture', objet: 'accord_d_assistance', objetId: session.user.email, detail: `ouvert jusqu'au ${echeance.toISOString()}` });
        return ctx.json({ echeance: await muralDuCentre(echeance) });
      }),

      retirerAssistance: createAuthEndpoint('/assistance/retirer', { method: 'POST', requireHeaders: true }, async (ctx) => {
        const session = await getSessionFromCtx(ctx);
        if (!session) throw APIError.fromStatus('UNAUTHORIZED');
        if ((session.session as { impersonatedBy?: string | null }).impersonatedBy) throw APIError.fromStatus('FORBIDDEN');
        const { retirerLAccord } = await import('@/lib/identite/assistance');
        const fermees = await retirerLAccord(session.user.id);
        await tracer({ sujet: session.user.email, role: 'compte', genre: 'ecriture', objet: 'accord_d_assistance', objetId: session.user.email, detail: 'retiré' });
        // La session close par le retrait se dit, comme celle qu'on termine.
        for (const par of fermees) {
          await tracer({ sujet: par, role: 'admin', genre: 'consultation', objet: 'voir_comme_assistance', objetId: session.user.email.toLowerCase(), detail: 'fermée' });
        }
        return ctx.json({ ok: true });
      }),

      sortirVoirComme: createAuthEndpoint('/voir-comme/sortir', { method: 'POST', requireHeaders: true }, async (ctx) => {
        const garde = ctx.context.createAuthCookie('admin_session');
        const cookie = await ctx.getSignedCookie(garde.name, ctx.context.secret);
        const session = await getSessionFromCtx(ctx).catch(() => null);
        const regardePar = (session?.session as { impersonatedBy?: string | null } | undefined)?.impersonatedBy;
        if (session && regardePar) await ctx.context.internalAdapter.deleteSession(session.session.token);
        expireCookie(ctx, garde);
        // Une session « voir comme » échue laisse le cookie de qui regardait :
        // on la lui rend s'il est encore valide, sinon on sort tout court.
        const [jeton, partage] = (cookie || '').split(':');
        const sienne = jeton ? await ctx.context.internalAdapter.findSession(jeton) : null;
        if (!sienne || (regardePar && sienne.session.userId !== regardePar)) {
          deleteSessionCookie(ctx);
          return ctx.json({ rendue: false });
        }
        await setSessionCookie(ctx, sienne, partage === '1');
        if (session && regardePar) {
          await tracer({
            sujet: sienne.user.email,
            role: lireLeChampRole((sienne.user as { role?: string | null }).role)[0] ?? 'inconnu',
            genre: 'consultation',
            objet: estDeDemonstration(session.user.email) ? 'voir_comme_demonstration' : 'voir_comme_assistance',
            objetId: session.user.email,
            detail: 'fermée'
          });
        }
        return ctx.json({ rendue: true });
      })
    }
  };
}
