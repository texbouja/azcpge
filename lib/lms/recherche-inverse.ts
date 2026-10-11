/**
 * **La recherche inverse** (chantier 0.35) — d'un endroit de l'aperçu à la
 * ligne du texte qui l'a produit, comme le Ctrl+clic d'un éditeur LaTeX.
 *
 * L'aperçu rend le texte bloc par bloc (`rendreParBlocs`) ; chaque bloc
 * garde sa **source**, les lignes dont il vient. On la cherche dans le texte
 * de l'éditeur plutôt que de compter des lignes : le rendu retire l'en-tête
 * YAML et les sources de la banque avant de découper, et les numéros ne
 * correspondraient plus. Deux blocs de même source se distinguent par leur
 * **rang** (le deuxième « 1. Montrer » est la deuxième occurrence).
 *
 * Dans un bloc de plusieurs lignes (une liste, un tableau), l'**extrait** —
 * le début du texte cliqué — désigne la ligne de l'élément ou de la rangée.
 *
 * Pur.
 */

export interface Cible {
  /** La source du bloc cliqué, telle que `rendreParBlocs` l'a lue. */
  source: string;
  /** Combien de blocs de même source le précèdent. */
  rang: number;
  /** Le début du texte cliqué, hors formules ; nul s'il n'y en a pas. */
  extrait?: string | null;
}

const normaliser = (t: string) => t.replace(/\r\n?/g, '\n');

/** Le texte d'une ligne, débarrassé du balisage courant, en mots simples. */
const plat = (ligne: string) =>
  ligne
    .replace(/^\s*(?:[-*+]|\d+[.)]|>|#{1,6}|\|)\s*/, '')
    .replace(/[*_`~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

/** La ligne (0 en tête) où commence la n-ième occurrence de `aiguille`, ou -1. */
function ligneDeLOccurrence(texte: string, aiguille: string, n: number): number {
  let depuis = 0;
  for (let k = 0; ; k++) {
    const i = texte.indexOf(aiguille, depuis);
    if (i < 0) return -1;
    // Une occurrence ne compte qu'en début de ligne : un bloc commence une ligne.
    if (i === 0 || texte[i - 1] === '\n') {
      if (k === n) return texte.slice(0, i).split('\n').length - 1;
    } else k--;
    depuis = i + 1;
  }
}

/** **La ligne du texte** pour une cible de l'aperçu ; `null` si rien ne s'y retrouve. */
export function ligneDeLaCible(texteBrut: string, cible: Cible): number | null {
  const texte = normaliser(texteBrut);
  const source = normaliser(cible.source).replace(/\n+$/, '');
  if (!source.trim()) return null;

  let debut = ligneDeLOccurrence(texte, source, cible.rang);
  // Un bloc coupé par une source de la banque ne se retrouve pas d'un tenant :
  // sa première ligne suffit à le situer.
  if (debut < 0) debut = ligneDeLOccurrence(texte, source.split('\n')[0], cible.rang);
  if (debut < 0) debut = ligneDeLOccurrence(texte, source.split('\n')[0], 0);
  if (debut < 0) return null;

  const extrait = cible.extrait ? plat(cible.extrait) : '';
  if (!extrait) return debut;
  const lignes = texte.split('\n');
  const hauteur = source.split('\n').length;
  for (let l = debut; l < Math.min(lignes.length, debut + hauteur); l++) {
    if (plat(lignes[l]).includes(extrait)) return l;
  }
  return debut;
}
