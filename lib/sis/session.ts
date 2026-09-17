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
import { ecransPourRoles, rolesConnus, type EcransAutorises } from '@/lib/sis/rbac';
import { logger } from '@/lib/logger';

export interface SessionSis {
  ok: boolean;
  /** `roles` et `ecrans` ne portent que quand `ok` vaut vrai. */
  roles?: string[];
  ecrans?: EcransAutorises;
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

/**
 * **Le compte courant est-il l'admin applicatif ?** — le rôle maison `admin`,
 * porté par `sisadmin@mpstar.ma`.
 *
 * La réponse ne vient que de **Stalwart** : le rôle s'accorde dans l'annuaire,
 * et l'annuaire seul en est l'autorité. La base SIS n'a pas voix ici — ce
 * qu'elle porte, c'est ce que le module *montre* (le RBAC d'écran), pas qui
 * administre. Les séparer tient une promesse simple : **une base SIS arrêtée
 * éteint le module `sis`, elle ne ferme pas le tableau de bord de Bulwark.**
 *
 * La doctrine appliquée (draft 0.02, arbitrage de Sadik) :
 *
 * - **`sisadmin@mpstar.ma`** porte le rôle maison `admin` — l'admin
 *   **applicatif**, sur `az.mpstar.ma` : le tableau de bord de Bulwark, et le
 *   SIS avec lui ;
 * - **`admin@mpstar.ma`** est l'admin de **Stalwart**, sur `mail.mpstar.ma`,
 *   et **rien n'y mène depuis `az.mpstar.ma`**. Son rôle est le built-in
 *   `Admin`, jamais un rôle maison : la résolution ne rend que les `Custom`,
 *   il ne répond donc jamais vrai ici — la séparation est structurelle, pas
 *   une liste d'exceptions.
 *
 * Elle ne jette pas, et un échec n'est jamais un admin : refus par défaut.
 */
export async function estAdminApplicatif(creds: StalwartCredentials): Promise<boolean> {
  try {
    return (await lireRolesDuCompte(creds)).includes('admin');
  } catch (error) {
    logger.warn('SIS : les rôles du compte sont illisibles, admin refusé', {
      error: message(error)
    });

    return false;
  }
}
