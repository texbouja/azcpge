/**
 * **Les rôles du centre, tenus par le socle** (chantier 0.15, lot 9 ; plan § 6).
 *
 * Ils vivent dans le compte Better Auth (`identite.user.role`, greffon
 * `admin`) : un ou plusieurs noms, séparés par des virgules. Le SIS et la
 * réserve d'Overleaf les lisent ici ; Stalwart n'en garde qu'une copie, que
 * le socle seul écrit (lot 10).
 */
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { user } from '@/db/schema/identite';
import { estUnRoleDeFonction } from '@/lib/identite/fonctions';

/** Le vocabulaire des rôles du centre — celui du RBAC d'écran. */
export const ROLES_DU_CENTRE = ['eleve', 'tutor', 'staff', 'superStaff', 'admin'] as const;
export type RoleDuCentre = (typeof ROLES_DU_CENTRE)[number];

const connus = new Set<string>(ROLES_DU_CENTRE);

/**
 * `"staff,superStaff"` → `["staff", "superStaff"]` ; hors vocabulaire, écarté.
 * Les rôles de fonction (`fonction-…`, 0.15.8) en sont : leurs droits sont
 * ceux que `rbac_ecrans` leur donne.
 */
export function lireLeChampRole(champ: string | null | undefined): RoleDuCentre[] {
  return [...new Set((champ ?? '').split(',').map((r) => r.trim()).filter((r) => connus.has(r) || estUnRoleDeFonction(r)))] as RoleDuCentre[];
}

/** Les rôles d'une adresse du centre ; un compte absent du socle n'en a aucun. */
export async function rolesDuSocle(adresse: string): Promise<RoleDuCentre[]> {
  const [ligne] = await baseSis()
    .select({ role: user.role })
    .from(user)
    .where(eq(user.email, adresse.trim().toLowerCase()))
    .limit(1);
  return lireLeChampRole(ligne?.role);
}

/**
 * Pose les rôles d'une adresse — le compte du socle naît s'il manque, sans
 * mot de passe (l'invitation lui en fera choisir un). Rend vrai si quelque
 * chose a changé.
 */
export async function poserLesRoles(adresse: string, nom: string, roles: readonly string[]): Promise<boolean> {
  const { identite } = await import('@/lib/identite/auth');
  const ctx = await identite().$context;
  const courriel = adresse.trim().toLowerCase();
  const champ = lireLeChampRole(roles.join(',')).join(',') || null;
  const existant = await ctx.internalAdapter.findUserByEmail(courriel);

  if (!existant) {
    await ctx.internalAdapter.createUser({ email: courriel, name: nom, emailVerified: true, role: champ }, { method: 'admin' });
  } else {
    const actuel = (existant.user as { role?: string | null }).role ?? null;
    if (lireLeChampRole(actuel).join(',') === (champ ?? '')) return false;
    await ctx.internalAdapter.updateUser(existant.user.id, { role: champ });
  }
  // Un rôle changé se copie aussitôt dans Stalwart (lot 10).
  const { copierLesRolesSansBloquer } = await import('@/lib/identite/copie-des-roles');
  await copierLesRolesSansBloquer(courriel);
  return true;
}
