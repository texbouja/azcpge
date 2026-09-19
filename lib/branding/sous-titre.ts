/**
 * **Le sous-titre de l'écran de connexion.**
 *
 * Il affichait « Webmail », figé dans les traductions : un centre qui s'appelle
 * autrement ne pouvait pas le dire. Il devient un réglage.
 *
 * `{centre}` y est remplacé par le nom de l'établissement — celui que
 * l'administration a déjà saisi sous *Company Name*. Écrire ce nom une seconde
 * fois dans le sous-titre donnerait deux endroits à corriger le jour où il
 * change, et l'un des deux serait oublié.
 */
export function resoudreSousTitre(modele: string, nomDuCentre: string): string {
  const texte = modele.trim();

  if (!texte) return '';

  // Le marqueur se tolère avec des espaces et quelle que soit la casse : il
  // est saisi à la main dans un champ d'administration.
  return texte.replace(/\{\s*centre\s*\}/gi, nomDuCentre.trim());
}
