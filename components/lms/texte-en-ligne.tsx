"use client";

import { useMemo, type ElementType } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { usePreambule } from "@/hooks/use-preambule";
import { macrosDuPreambule } from "@/lib/lms/preambule";

/** Un texte court et ses formules `$…$`, rendues par KaTeX ; le reste échappé. Pur. */
export function enLigneAvecFormules(texte: string, macros: Readonly<Record<string, string>> = macrosDuPreambule()): string {
  const echapper = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  return texte
    .split(/(\$[^$]+\$)/)
    .map((x) => (/^\$[^$]+\$$/.test(x) ? katex.renderToString(x.slice(1, -1), { throwOnError: false, macros: { ...macros } }) : echapper(x)))
    .join("");
}

/**
 * **Un texte qu'on lit, ses formules rendues** (Sadik, 26 oct.) — un titre,
 * une description, un résumé : partout où le LMS et le Mur montrent un texte
 * écrit par quelqu'un, `$…$` passe par KaTeX, avec les macros du préambule
 * du centre. Les retours à la ligne se gardent par la classe
 * (`whitespace-pre-wrap`), comme avant.
 */
export function TexteEnLigne({ texte, as: Element = "span", className, title }: { texte: string; as?: ElementType; className?: string; title?: string }) {
  const macros = usePreambule();
  const html = useMemo(() => enLigneAvecFormules(texte, macros), [texte, macros]);
  return <Element className={className} title={title} dangerouslySetInnerHTML={{ __html: html }} />;
}
