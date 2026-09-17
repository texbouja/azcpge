/**
 * La session SIS d'un compte — la résolution complète, en un seul endroit.
 *
 * Les rôles d'abord (`roles.ts`, les trois paliers), puis le filtre du
 * vocabulaire maison et les écrans (`rbac.ts`). Deux consommateurs, une seule
 * vérité : la route `GET /api/sis/session`, qui la rend au navigateur, et la
 * détection de l'admin applicatif du webmail (`app/api/admin/auth`), qui la
 * sonde — le rôle `admin` y ouvre le tableau de bord, comme partout ailleurs.
 *
 * Elle ne jette pas : un échec se dit, avec sa cause — Stalwart ou la base.
 * Le consommateur décide ce qu'il en fait (une réponse d'erreur côté route,
 * un refus côté sonde : échec = pas admin, jamais l'inverse).
 */
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { lireRolesDuCompte } from '@/lib/sis/roles';
import { ecransPourRoles, rolesConnus, type AccesEcran } from '@/lib/sis/rbac';

export interface SessionSis {
  ok: boolean;
  /** `roles` et `ecrans` ne portent que quand `ok` vaut vrai. */
  roles?: string[];
  ecrans?: Record<string, AccesEcran>;
  /** `stalwart` — le whoami ou l'annuaire n'a pas répondu ; `base` — la base SIS. */
  cause?: 'stalwart' | 'base';
  erreur?: string;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : 'inconnu';
}

/** La session SIS du compte dont on tient les credentials. */
export async function sessionSis(creds: StalwartCredentials): Promise<SessionSis> {
  let roles: string[];

  try {
    roles = await lireRolesDuCompte(creds);
  } catch (error) {
    return { ok: false, cause: 'stalwart', erreur: message(error) };
  }

  // L'étalon nu n'a rien à demander à la base : aucun rôle, aucun écran.
  if (roles.length === 0) {
    return { ok: true, roles: [], ecrans: {} };
  }

  try {
    // Le vocabulaire des rôles maison est celui du RBAC d'écran : les
    // descriptions built-in (« User ») restent dehors, et un rôle sans
    // écran n'est pas un rôle du SIS.
    const connus = await rolesConnus();
    const maison = roles.filter((role) => connus.has(role));

    return { ok: true, roles: maison, ecrans: await ecransPourRoles(maison) };
  } catch (error) {
    return { ok: false, cause: 'base', erreur: message(error) };
  }
}
