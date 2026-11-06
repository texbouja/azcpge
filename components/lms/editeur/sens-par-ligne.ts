import type { Extension } from "@codemirror/state";
import { sensDuTexte } from "@/lib/sis/sens-du-texte";

/**
 * **Le sens d'écriture, ligne par ligne**, dans l'éditeur Markdown — le
 * pendant de `sens-d-ecriture.ts` (Tiptap). Chaque ligne prend le sens de son
 * premier caractère fort (`sensDuTexte`, formules exclues) ; le curseur et la
 * sélection le suivent (`perLineTextDirection`). Rien ne s'enregistre : le
 * sens se pose à l'affichage. Les modules se passent : CodeMirror se charge à
 * la demande.
 */
export function sensParLigne(cm: { EditorView: typeof import("@codemirror/view").EditorView; ViewPlugin: typeof import("@codemirror/view").ViewPlugin; Decoration: typeof import("@codemirror/view").Decoration }): Extension {
  const { EditorView, ViewPlugin, Decoration: D } = cm;
  const lignes = { rtl: D.line({ attributes: { dir: "rtl" } }), ltr: D.line({ attributes: { dir: "ltr" } }) };
  const poser = (vue: InstanceType<typeof EditorView>) => {
    const poses = [];
    for (const { from, to } of vue.visibleRanges) {
      for (let pos = from; pos <= to; ) {
        const l = vue.state.doc.lineAt(pos);
        const sens = sensDuTexte(l.text);
        if (sens) poses.push(lignes[sens].range(l.from));
        pos = l.to + 1;
      }
    }
    return D.set(poses);
  };
  return [
    EditorView.perLineTextDirection.of(true),
    ViewPlugin.define(
      (vue) => ({
        decorations: poser(vue),
        update(u) {
          if (u.docChanged || u.viewportChanged) this.decorations = poser(u.view);
        },
      }),
      { decorations: (p) => p.decorations }
    ),
  ];
}
