"use client";

import { useEffect, useRef } from "react";

/**
 * **L'éditeur de texte pur** de la planche en Markdown (0.22, lot 6) —
 * CodeMirror 6, chargé à l'ouverture de cet écran seulement : le texte du
 * colleur reste tel qu'il l'écrit, formules `$…$` comprises.
 *
 * **`[[` propose les fichiers du dépôt de la séance** (0.22.9) : le choix
 * écrit `![[nom]]` à la place de ce qui était tapé.
 *
 * **Et les planches de la banque** (0.30) : le choix écrit le lien, puis le
 * remplace par le texte copié dès que `inclure` le rend.
 */
interface Vue {
  dispatch: (t: unknown) => void;
  state: { sliceDoc: (a: number, b: number) => string; doc: { toString: () => string } };
}

export function EditeurMarkdown({
  valeur,
  onChange,
  fichiers = [],
  banque = [],
  inclure,
  detailBanque,
}: {
  valeur: string;
  onChange: (texte: string) => void;
  fichiers?: string[];
  /** Les planches de la banque, `Nom#Planche N`. */
  banque?: string[];
  /** Le texte copié d'une planche de la banque, ou rien. */
  inclure?: (lien: string) => Promise<string | null>;
  detailBanque?: string;
}) {
  const hote = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  // La liste suit le dépôt sans recréer l'éditeur.
  const fichiersRef = useRef(fichiers);
  fichiersRef.current = fichiers;
  const banqueRef = useRef({ banque, inclure, detailBanque });
  banqueRef.current = { banque, inclure, detailBanque };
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
          // Les `]]` que CodeMirror a fermés d'office, à la frappe de `[[`, s'avalent aussi.
          const poser = (view: Vue, to: number, nom: string) => {
            const fermants = /^\]{0,2}/.exec(view.state.sliceDoc(to, to + 2))?.[0].length ?? 0;
            const lien = `![[${nom}]]`;
            view.dispatch({ changes: { from: tape.from, to: to + fermants, insert: lien } });
            return lien;
          };
          const { banque: planches, inclure: copier, detailBanque: detail } = banqueRef.current;
          return {
            from: apres,
            options: [
              ...fichiersRef.current.map((nom) => ({
                label: nom,
                type: "file",
                apply: (view: Vue, _c: unknown, _from: number, to: number) => void poser(view, to, nom),
              })),
              ...planches.map((cle) => ({
                label: cle,
                type: "text",
                detail,
                apply: (view: Vue, _c: unknown, _from: number, to: number) => {
                  const lien = poser(view, to, cle);
                  // Le lien reste si la copie échoue : l'enregistrement la retentera.
                  void copier?.(lien).then((texte) => {
                    if (!texte) return;
                    const ici = view.state.doc.toString().indexOf(lien, Math.max(0, tape.from - 200));
                    if (ici >= 0) view.dispatch({ changes: { from: ici, to: ici + lien.length, insert: texte } });
                  });
                },
              })),
            ],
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
