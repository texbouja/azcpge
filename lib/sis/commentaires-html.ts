/**
 * **Les commentaires HTML d'un Markdown, retirés à l'affichage** (6 nov.
 * 2026) — `<!-- … -->` est une note de l'auteur, qu'aucun lecteur ne voit :
 * ni markdown-it (HTML invisible), ni cmarker (PDF). Le rendu des messages
 * et des énoncés (`TexteDeMessage`) les montrait tels quels. Le code — bloc
 * clôturé ou `en ligne` — garde les siens. Un commentaire jamais fermé cache
 * la suite, comme dans un navigateur. Pur ; le contenu enregistré ne change
 * pas.
 */
const MORCEAUX = /(^|\n)(```|~~~)[^\n]*\n[\s\S]*?(\n\2[^\n]*(?=\n|$)|$)|(`+)[^`][\s\S]*?\4|<!--[\s\S]*?(?:-->|$)/g;

export function sansCommentaires(markdown: string): string {
  if (!markdown.includes('<!--')) return markdown;
  return markdown.replace(MORCEAUX, (m: string) => (m.startsWith('<!--') ? '' : m));
}
