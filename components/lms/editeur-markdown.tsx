"use client";

import { useEffect, useRef } from "react";

/**
 * **L'éditeur de texte pur** de la planche en Markdown (0.22, lot 6) —
 * CodeMirror 6, chargé à l'ouverture de cet écran seulement : le texte du
 * colleur reste tel qu'il l'écrit, formules `$…$` comprises.
 *
 * **`[[` propose les fichiers du dépôt de la séance** (0.22.9) : le choix
 * écrit `![[nom]]` à la place de ce qui était tapé.
 */
export function EditeurMarkdown({ valeur, onChange, fichiers = [] }: { valeur: string; onChange: (texte: string) => void; fichiers?: string[] }) {
  const hote = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  // La liste suit le dépôt sans recréer l'éditeur.
  const fichiersRef = useRef(fichiers);
  fichiersRef.current = fichiers;
  const initiale = useRef(valeur);

  useEffect(() => {
    let vue: { destroy: () => void } | null = null;
    let vivant = true;
    (async () => {
      const [{ EditorView, basicSetup }, { markdown, markdownLanguage }] = await Promise.all([import("codemirror"), import("@codemirror/lang-markdown")]);
      if (!vivant || !hote.current) return;
      const inclusions = markdownLanguage.data.of({
        autocomplete: (ctx: { matchBefore: (re: RegExp) => { from: number; to: number; text: string } | null; explicit: boolean }) => {
          const tape = ctx.matchBefore(/!?\[\[[^\]\n]*/);
          if (!tape) return null;
          // Le filtre lit ce qui suit `[[` ; le choix remplace depuis `[[` (ou `!`).
          const apres = tape.from + tape.text.indexOf("[[") + 2;
          return {
            from: apres,
            options: fichiersRef.current.map((nom) => ({
              label: nom,
              type: "file",
              apply: (view: { dispatch: (t: unknown) => void }, _c: unknown, _from: number, to: number) =>
                view.dispatch({ changes: { from: tape.from, to, insert: `![[${nom}]]` } }),
            })),
            filter: true,
          };
        },
      });
      vue = new EditorView({
        doc: initiale.current,
        parent: hote.current,
        extensions: [
          basicSetup,
          markdown(),
          inclusions,
          EditorView.lineWrapping,
          EditorView.updateListener.of((u) => {
            if (u.docChanged) onChangeRef.current(u.state.doc.toString());
          }),
        ],
      });
    })();
    return () => {
      vivant = false;
      vue?.destroy();
    };
  }, []);

  return <div ref={hote} className="min-h-[240px] overflow-hidden rounded-md border border-border text-sm [&_.cm-editor]:min-h-[240px] [&_.cm-editor.cm-focused]:outline-none" />;
}
