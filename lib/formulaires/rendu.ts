/**
 * **Le texte d'un formulaire, rendu** (chantier 0.68) — énoncés et choix
 * passent par le rendu de la plateforme : markdown-it, KaTeX, le nettoyage.
 * Un texte d'un seul paragraphe se rend sans lui : un titre reste un titre.
 */
import { rendreMarkdown } from '@/lib/lms/rendu-markdown';

export function rendreLeTexte(texte: string, macros: Readonly<Record<string, string>>): string {
  const html = rendreMarkdown(texte, { macros }).trim();
  const seul = /^<p(?:\s[^>]*)?>([\s\S]*)<\/p>$/.exec(html);
  return seul && !seul[1].includes('<p') ? seul[1] : html;
}
