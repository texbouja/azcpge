"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { rendreDiapositives, rendreMarkdown } from "@/lib/lms/rendu-markdown";
import "katex/dist/katex.min.css";
import "@/components/lms/editeur/editeur.css";

/**
 * **La visionneuse** (0.32.1) — le rendu markdown-it + KaTeX d'un texte, à
 * chaque frappe ; en *présentation*, une diapositive 16:9 par morceau
 * séparé par `---`. Le HTML vient de `rendreMarkdown`, nettoyé.
 */
export function VisionneuseMarkdown({ texte, images, presentation = false, className }: { texte: string; images?: ReadonlyMap<string, string>; presentation?: boolean; className?: string }) {
  const rendu = useMemo(() => (presentation ? rendreDiapositives(texte, { images }) : rendreMarkdown(texte, { images })), [texte, images, presentation]);
  if (Array.isArray(rendu)) {
    return (
      <div className={cn("md-presentation", className)}>
        {rendu.map((html, i) => (
          <section key={i} className="md-diapo md-rendu" dangerouslySetInnerHTML={{ __html: html }} />
        ))}
      </div>
    );
  }
  return <div className={cn("md-rendu", className)} dangerouslySetInnerHTML={{ __html: rendu }} />;
}
