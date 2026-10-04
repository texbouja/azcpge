/**
 * **Le filtre d'une grille porte sur ce que la ligne montre** : la classe, le
 * cursus, le téléphone, les matières, le titre — pas seulement le nom. Taper
 * « MP2 » dans les élèves doit rendre la MP2.
 *
 * Chaque mot cherché doit se trouver dans l'un des champs, accents et casse
 * ignorés : « mp2 alami » rend l'Alami de MP2, « eleve » trouve « Élève ».
 */
function replier(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

export function correspond(cherche: string, champs: Array<string | number | null | undefined>): boolean {
  const mots = replier(cherche).split(/\s+/).filter(Boolean);
  if (mots.length === 0) return true;
  const botte = champs
    .filter((c) => c !== null && c !== undefined && c !== '')
    .map((c) => replier(String(c)))
    .join('\n');
  return mots.every((mot) => botte.includes(mot));
}
