import { apiFetch } from '@/lib/browser-navigation';

/**
 * Les emplacements de cookies qui portent une session, demandés au serveur.
 *
 * Le navigateur ne peut pas les lire lui-même : les cookies de session sont
 * `httpOnly`, et c'est bien ainsi. Les chemins de restauration antérieurs au
 * multi-comptes pariaient donc sur l'emplacement 0 — le seul qu'ils pouvaient
 * nommer sans rien savoir. Ils demandent désormais.
 *
 * Ne jette jamais : une liste vide est une réponse, et elle conduit à la page
 * de connexion comme il se doit.
 */
export async function emplacementsAvecSession(): Promise<number[]> {
  try {
    const reponse = await apiFetch('/api/auth/session/slots');

    if (!reponse.ok) return [];

    const corps = (await reponse.json()) as { slots?: unknown };

    return Array.isArray(corps.slots)
      ? corps.slots.filter((slot): slot is number => typeof slot === 'number')
      : [];
  } catch {
    return [];
  }
}
