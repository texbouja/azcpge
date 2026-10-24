import { Node, mergeAttributes } from "@tiptap/core";

/**
 * **L'inclusion d'un fichier du dépôt** dans le texte riche d'une planche
 * (chantier 0.22.9) — un bloc qui ne s'édite pas, posé par le bouton
 * *Insérer un fichier* : il montre le nom, et s'écrit `![[nom]]` dans le
 * Markdown que Typst compose (`tiptapEnMarkdown`).
 */
export const Inclusion = Node.create({
  name: "inclusion",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      nom: { default: null },
      page: { default: null },
      /** La taille d'Obsidian, telle qu'écrite après le `|` : `300`, `300x200` (0.32.12). */
      taille: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-inclusion]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const nom = String(node.attrs.nom ?? "");
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-inclusion": nom,
        class: "my-1 inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/50 px-2 py-1 text-xs font-medium",
        title: nom,
      }),
      `▣ ${nom}${node.attrs.page ? ` · p. ${node.attrs.page}` : ""}${node.attrs.taille ? ` · ${node.attrs.taille}` : ""}`,
    ];
  },
});
