/**
 * **Une session d'assistance** (chantier 0.16, lot 7) : *voir comme* sur un
 * vrai compte, par l'admin, avec l'accord de la personne. Depuis 0.02.7,
 * elle corrige le SIS et le LMS (FOUNDATIONS, décision 8) : la garde en
 * trace chaque écriture au nom de l'admin (`assistance`). Les réglages
 * personnels, eux, restent fermés (`enAssistance`). La démonstration
 * s'écrit sans formalité : ses données sont fictives.
 */
import { identiteDuSocle } from '@/lib/identite/mode';
import { estDeDemonstration } from '@/lib/identite/voir-comme';

/** Vrai si ces en-têtes portent une session « voir comme » sur un vrai compte. */
export async function enAssistance(headers: Headers): Promise<boolean> {
  if (!identiteDuSocle()) return false;
  const { identite } = await import('@/lib/identite/auth');
  const session = await identite().api.getSession({ headers }).catch(() => null);
  if (!session) return false;
  return !!(session.session as { impersonatedBy?: string | null }).impersonatedBy && !estDeDemonstration(session.user.email);
}

/** Qui assiste qui : l'adresse de l'admin et celle de la personne, ou rien. */
export async function assistance(headers: Headers): Promise<{ par: string; pour: string } | null> {
  if (!identiteDuSocle()) return null;
  const { identite } = await import('@/lib/identite/auth');
  const session = await identite().api.getSession({ headers }).catch(() => null);
  const par = (session?.session as { impersonatedBy?: string | null } | undefined)?.impersonatedBy;
  if (!session || !par || estDeDemonstration(session.user.email)) return null;
  const ctx = await identite().$context;
  const admin = await ctx.internalAdapter.findUserById(par).catch(() => null);
  return { par: admin?.email ?? par, pour: session.user.email };
}

/** Une écriture : toute méthode qui n'est pas une lecture. Pur. */
export const estUneEcriture = (methode: string | undefined) => !['GET', 'HEAD', 'OPTIONS'].includes((methode ?? 'GET').toUpperCase());
