/**
 * **Une session d'assistance est en lecture seule** (chantier 0.16, lot 7) :
 * la trace attribuerait à la personne ce que l'admin aurait fait. La
 * démonstration, elle, s'écrit : ses données sont fictives.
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

/** Une écriture : toute méthode qui n'est pas une lecture. Pur. */
export const estUneEcriture = (methode: string | undefined) => !['GET', 'HEAD', 'OPTIONS'].includes((methode ?? 'GET').toUpperCase());
