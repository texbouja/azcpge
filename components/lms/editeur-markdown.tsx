"use client";

import { useEffect, useRef } from "react";

/**
 * **L'éditeur de texte pur** de la planche en Markdown (0.22, lot 6) —
 * CodeMirror 6, chargé à l'ouverture de cet écran seulement : le texte du
 * colleur reste tel qu'il l'écrit, formules `$…$` comprises.
 */
export function EditeurMarkdown({ valeur, onChange }: { valeur: string; onChange: (texte: string) => void }) {
  const hote = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const initiale = useRef(valeur);

  useEffect(() => {
    let vue: { destroy: () => void } | null = null;
    let vivant = true;
    (async () => {
      const [{ EditorView, basicSetup }, { markdown }] = await Promise.all([import("codemirror"), import("@codemirror/lang-markdown")]);
      if (!vivant || !hote.current) return;
      vue = new EditorView({
        doc: initiale.current,
        parent: hote.current,
        extensions: [
          basicSetup,
          markdown(),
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
