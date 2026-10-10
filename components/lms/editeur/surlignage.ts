import { HighlightStyle } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";

/**
 * **La coloration du Markdown** (0.32.1) — par classes, que
 * `editeur.css` teinte en clair et en sombre : titres, emphase, liens,
 * code, formules et leurs commandes, inclusions, commentaires.
 */
export const surlignageMarkdown = HighlightStyle.define([
  { tag: t.heading1, class: "md-t-titre md-t-titre1" },
  { tag: t.heading2, class: "md-t-titre md-t-titre2" },
  { tag: [t.heading3, t.heading4, t.heading5, t.heading6], class: "md-t-titre" },
  { tag: t.strong, class: "md-t-gras" },
  { tag: t.emphasis, class: "md-t-italique" },
  { tag: t.strikethrough, class: "md-t-barre" },
  { tag: [t.link, t.url], class: "md-t-lien" },
  { tag: t.monospace, class: "md-t-code" },
  { tag: t.quote, class: "md-t-citation" },
  { tag: t.special(t.string), class: "md-t-formule" },
  { tag: t.keyword, class: "md-t-commande" },
  { tag: [t.processingInstruction, t.contentSeparator, t.meta], class: "md-t-marque" },
  { tag: t.comment, class: "md-t-commentaire" },
  // L'en-tête YAML (0.32.7) : ses clés, ses valeurs.
  { tag: [t.propertyName, t.definition(t.propertyName)], class: "md-t-yaml-cle" },
  { tag: [t.string, t.number, t.bool, t.null, t.atom], class: "md-t-yaml-valeur" },
]);
