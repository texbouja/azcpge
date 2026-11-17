/**
 * **Les rôles de fonction** (chantier 0.15.8) — une personne qui travaille
 * pour le centre sans boîte au centre : la restauration, l'internat… Elle se
 * connecte au socle avec son adresse à elle, n'entre qu'au Mur, et n'y voit
 * que ce que sa fonction ouvre — ses lignes dans `rbac_ecrans`.
 *
 * Module pur : le navigateur et le serveur le lisent.
 */
export const PREFIXE_DE_FONCTION = 'fonction-';

const NOM = /^fonction-[a-z][a-z0-9-]*$/;

export function estUnRoleDeFonction(role: string): boolean {
  return NOM.test(role);
}

/** Un compte qui ne porte que des rôles de fonction : sans boîte, au Mur seul. */
export function estUnCompteDeFonction(roles: readonly string[] | null | undefined): boolean {
  return !!roles?.length && roles.every(estUnRoleDeFonction);
}
