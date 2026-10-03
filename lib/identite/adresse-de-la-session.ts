/**
 * **Qui demande, selon le socle** (chantier 0.15.1) — l'adresse de la session
 * Better Auth, jamais un nom que le navigateur déclare.
 *
 * Les routes héritées de Bulwark identifiaient la personne par un cookie
 * (`jmap_stalwart_ctx`) que le navigateur faisait poser lui-même, avec le nom
 * de son choix : un jeton Bearer n'y était vérifié que dans sa forme. Depuis
 * 0.15, tout jeton est un Bearer — n'importe qui se disait n'importe qui.
 */
import { identiteDuSocle } from '@/lib/identite/mode';

/** L'adresse de la session du socle, en minuscules ; `null` sans session. */
export async function adresseDeLaSession(headers: Headers): Promise<string | null> {
  if (!identiteDuSocle()) return null;
  const { identite } = await import('@/lib/identite/auth');
  const session = await identite().api.getSession({ headers }).catch(() => null);
  return session?.user?.email?.trim().toLowerCase() ?? null;
}
