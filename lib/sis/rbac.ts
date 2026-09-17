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

const RANG: Record<string, number> = { aucun: 0, lecture: 1, ecriture: 2 };

/** Les noms de rôles que le RBAC d'écran connaît — le vocabulaire maison. */
export async function rolesConnus(): Promise<Set<string>> {
  const lignes = await baseSis().selectDistinct({ role: rbacEcrans.role }).from(rbacEcrans);

  return new Set(lignes.map((ligne) => ligne.role));
}

/** Les écrans d'un compte — le plus large de ses rôles, par écran. */
export async function ecransPourRoles(roles: string[]): Promise<Record<string, AccesEcran>> {
  if (roles.length === 0) {
    return {};
  }

  const lignes = await baseSis()
    .select()
    .from(rbacEcrans)
    .where(inArray(rbacEcrans.role, roles));

  const ecrans: Record<string, AccesEcran> = {};

  for (const ligne of lignes) {
    const rang = RANG[ligne.acces] ?? 0;
    const courant = RANG[ecrans[ligne.ecran] ?? 'aucun'] ?? 0;

    if (rang > courant) {
      ecrans[ligne.ecran] = ligne.acces as AccesEcran;
    }
  }

  return ecrans;
}
