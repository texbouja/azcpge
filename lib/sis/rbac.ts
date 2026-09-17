/**
 * Le RBAC d'écran — la lecture, côté base SIS.
 *
 * Ce que l'application **montre** ; ce que le compte peut dans Stalwart est
 * une autre affaire (permissions du rôle). Le vocabulaire des rôles maison,
 * c'est celui que cette table connaît — un rôle sans écran n'est pas un rôle
 * du SIS. Le cumul de rôles prend le plus large, et l'absence de ligne vaut
 * refus : la table est une liste blanche.
 */
import { inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { rbacEcrans } from '@/db/schema';

export type AccesEcran = 'lecture' | 'ecriture';

/** Écran → action → accès. Un écran sans action permise n'y figure pas. */
export type EcransAutorises = Record<string, Record<string, AccesEcran>>;

const RANG: Record<string, number> = { aucun: 0, lecture: 1, ecriture: 2 };

/** Les noms de rôles que le RBAC d'écran connaît — le vocabulaire maison. */
export async function rolesConnus(): Promise<Set<string>> {
  const lignes = await baseSis().selectDistinct({ role: rbacEcrans.role }).from(rbacEcrans);

  return new Set(lignes.map((ligne) => ligne.role));
}

/**
 * Les écrans d'un compte : **par écran, et par action** — le plus large de
 * ses rôles pour chacune.
 *
 * La table est `(rôle × écran × action × accès)`, et la session garde les
 * quatre : replier les actions en un seul accès par écran ferait d'un
 * `superStaff` qui *consulte* les inscriptions et les *écrit* un seul verdict
 * « écriture », et le garde d'écriture n'aurait plus rien à interroger.
 * L'écran reste visible dès qu'une action est permise ; l'action reste ce
 * qu'on vérifie avant d'écrire.
 */
export async function ecransPourRoles(roles: string[]): Promise<EcransAutorises> {
  if (roles.length === 0) {
    return {};
  }

  const lignes = await baseSis()
    .select()
    .from(rbacEcrans)
    .where(inArray(rbacEcrans.role, roles));

  const ecrans: EcransAutorises = {};

  for (const ligne of lignes) {
    const rang = RANG[ligne.acces] ?? 0;

    // `aucun` est une ligne qui dit non : elle n'ouvre rien, et elle n'écrase
    // pas non plus ce qu'un autre rôle du cumul a ouvert.
    if (rang === 0) {
      continue;
    }

    const actions = (ecrans[ligne.ecran] ??= {});
    const courant = RANG[actions[ligne.action] ?? 'aucun'] ?? 0;

    if (rang > courant) {
      actions[ligne.action] = ligne.acces as AccesEcran;
    }
  }

  return ecrans;
}

/**
 * L'accès d'un compte à une action d'un écran — la seule lecture que les
 * routes d'écriture ont le droit de faire. Rien, c'est refus : la table est
 * une liste blanche, et l'absence de ligne n'est pas un oubli.
 */
export function accesA(
  ecrans: EcransAutorises,
  ecran: string,
  action: string
): AccesEcran | undefined {
  return ecrans[ecran]?.[action];
}

/** Le compte peut-il écrire cette action de cet écran ? */
export function peutEcrire(ecrans: EcransAutorises, ecran: string, action: string): boolean {
  return accesA(ecrans, ecran, action) === 'ecriture';
}
