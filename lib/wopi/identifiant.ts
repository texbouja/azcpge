/**
 * **L'identifiant WOPI d'un fichier** (chantier 0.50) — `compte~nœud`.
 *
 * Un nœud JMAP n'est unique que dans son compte (`y`, `z`, `7` : relevé du
 * 11 oct.). WOPI exige un identifiant unique pour tout fichier de l'hôte, et
 * OnlyOffice réunit dans une même session d'édition ceux qui ouvrent le même
 * — deux fichiers de deux comptes, de même nœud, se seraient mêlés. Le compte
 * entre donc dans l'identifiant. `~` n'apparaît ni dans un identifiant JMAP
 * ni dans un compte, et passe dans une adresse sans encodage.
 *
 * Pur.
 */
const SEPARATEUR = '~';

export const idWopi = (compte: string, noeud: string): string => `${compte}${SEPARATEUR}${noeud}`;

export function lireIdWopi(id: string): { compte: string; noeud: string } | null {
  const i = id.indexOf(SEPARATEUR);
  if (i <= 0 || i === id.length - 1) return null;
  return { compte: id.slice(0, i), noeud: id.slice(i + 1) };
}
