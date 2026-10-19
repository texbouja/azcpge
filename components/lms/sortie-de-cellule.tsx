"use client";

import { useMemo } from "react";
import katex from "katex";
import type { Sortie } from "@/lib/lms/execution";
import { rendreMarkdown } from "@/lib/lms/rendu-markdown";
import { usePreambule } from "@/hooks/use-preambule";
import { cn } from "@/lib/utils";

/** Le LaTeX d'un objet (`_repr_latex_`) : `$…$`, `$$…$$` ou `\[…\]`, sans ses délimiteurs. */
export function sansDelimiteurs(latex: string): string {
  const t = latex.trim();
  const m = /^\$\$([\s\S]*)\$\$$/.exec(t) ?? /^\$([\s\S]*)\$$/.exec(t) ?? /^\\\[([\s\S]*)\\\]$/.exec(t);
  return (m ? m[1] : t).trim();
}

/**
 * **Une sortie de cellule** (chantier 0.70.1) — une donnée venue de la page
 * d'exécution, mise en forme ici, jamais insérée telle quelle :
 *
 * - le LaTeX (sympy) par KaTeX, avec le préambule du centre ;
 * - une figure SVG ou PNG en image — un SVG ne s'y exécute pas ;
 * - le Markdown (`IPython.display.Markdown`) par le rendu du socle, nettoyé ;
 * - le reste en texte.
 */
export function SortieDeCellule({ sortie }: { sortie: Sortie }) {
  const macros = usePreambule();
  const html = useMemo(() => {
    if (sortie.genre === "latex") return katex.renderToString(sansDelimiteurs(sortie.texte), { displayMode: true, throwOnError: false, macros: { ...macros } });
    if (sortie.genre === "markdown") return rendreMarkdown(sortie.texte, { macros });
    return null;
  }, [sortie, macros]);

  if (html !== null) return <div className={cn(sortie.genre === "latex" ? "overflow-x-auto text-start [&_.katex-display]:my-1 [&_.katex-display]:text-start" : "md-cellule-markdown")} dangerouslySetInnerHTML={{ __html: html }} />;
  if (sortie.genre === "svg" || sortie.genre === "png") {
    const src = sortie.genre === "svg" ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sortie.texte)}` : `data:image/png;base64,${sortie.texte.replace(/[^A-Za-z0-9+/=]/g, "")}`;
    return <img src={src} alt="" className="md-cellule-figure max-w-full bg-white" />;
  }
  const erreur = sortie.genre === "erreur" || sortie.genre === "erreur-flux";
  return <pre className={cn("overflow-x-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed", erreur && "text-destructive")}>{sortie.texte}</pre>;
}
