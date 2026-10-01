/**
 * **Qui atteste** : le socle (chantier 0.15), ou encore Stalwart.
 *
 * Basculement, pas coexistence (`AGENTS.md`) : la variable `IDENTITE` vaut
 * `socle` sur un déploiement passé à l'identité du socle, et rien d'autre ne
 * change de méthode à côté.
 */
export const CHEMIN_IDENTITE = '/api/identite';

/** L'audience des jetons que le socle signe pour Stalwart (`requireAudience`). */
export const AUDIENCE_STALWART = 'stalwart';

export function identiteDuSocle(): boolean {
  return process.env.IDENTITE === 'socle';
}

/** L'adresse publique du socle — l'émetteur des jetons. Jette si absente. */
export function urlDuSocle(): string {
  const url = process.env.IDENTITE_URL?.trim().replace(/\/+$/, '');
  if (!url) throw new Error('IDENTITE_URL manque — l’adresse publique du socle n’est pas déclarée.');
  return url;
}

/**
 * Stalwart vu du socle : par le réseau des conteneurs, jamais par l'adresse
 * publique. Le navigateur, lui, ne le voit plus (relais `/jmap`).
 */
export function stalwartInterne(): string {
  const url = process.env.STALWART_INTERNE?.trim().replace(/\/+$/, '');
  if (!url) throw new Error('STALWART_INTERNE manque — l’adresse de Stalwart vue du socle n’est pas déclarée.');
  return url;
}
