import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as NoeudPM } from "@tiptap/pm/model";
import { sensDuTexte } from "@/lib/sis/sens-du-texte";

/**
 * **Le sens d'écriture, bloc par bloc** — un paragraphe arabe s'écrit et se
 * lit de droite à gauche, un paragraphe français de gauche à droite, dans le
 * même texte, au premier caractère fort de chaque bloc (`sensDuTexte`) —
 * une formule en tête n'en décide pas, ce que `dir="auto"` ne sait pas faire.
 *
 * **Rien ne s'enregistre** : le sens se pose à l'affichage (décorations), il
 * ne devient jamais un attribut du contenu (AGENTS.md, Données et
 * présentation). Un bloc qui porte déjà un `dir` explicite le garde.
 */
/** Les blocs qui prennent un sens : ceux qui portent du texte, et les listes et tableaux qui les rangent. */
const CONTENANTS = new Set(["bulletList", "orderedList", "taskList", "blockquote", "table"]);

/** Le sens se pose sur le bloc le plus extérieur ; ses blocs intérieurs en héritent. */
function decorations(doc: NoeudPM): DecorationSet {
  const poses: Decoration[] = [];
  doc.descendants((n, pos) => {
    if (!n.isBlock || n.type.spec.code) return false;
    if (n.attrs.dir) return false;
    if (n.isTextblock || CONTENANTS.has(n.type.name)) {
      const sens = sensDuTexte(n.textContent);
      if (sens) poses.push(Decoration.node(pos, pos + n.nodeSize, { dir: sens }));
      return false;
    }
    return true;
  });
  return DecorationSet.create(doc, poses);
}

const CLE = new PluginKey<DecorationSet>("sensDEcriture");

/** Pour Tiptap. */
export const SensDEcriture = Extension.create({
  name: "sensDEcriture",
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: CLE,
        state: {
          init: (_, etat) => decorations(etat.doc),
          apply: (tr, avant) => (tr.docChanged ? decorations(tr.doc) : avant),
        },
        props: { decorations: (etat) => CLE.getState(etat) },
      }),
    ];
  },
});
