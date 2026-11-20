"use client";

import { useMemo } from "react";
import { usePreambule } from "@/hooks/use-preambule";
import { rendreMarkdown } from "@/lib/lms/rendu-markdown";
import { ENCADRES_INTEGRES } from "@/lib/lms/encadres";
import { cn } from "@/lib/utils";
import "@/components/lms/editeur/editeur.css";

/**
 * **Un texte de l'auteur, rendu par la chaîne de la plateforme** (0.68.1) —
 * markdown-it, KaTeX avec les macros du préambule, les encadrés intégrés, le
 * nettoyage : le même rendu que les documents (`.md-rendu`, 72 caractères
 * par ligne). `compact` : sur une carte, sans marges entre les blocs, les
 * titres à la taille du texte, coupé à deux lignes.
 */
export function TexteMarkdown({ texte, compact = false, className }: { texte: string; compact?: boolean; className?: string }) {
  const macros = usePreambule();
  const html = useMemo(() => rendreMarkdown(texte, { macros, encadres: ENCADRES_INTEGRES }), [texte, macros]);
  // `.md-rendu` pose sa taille et sa couleur hors des couches de Tailwind, qui
  // perdraient contre elle : l'enveloppe les porte, le rendu en hérite.
  return (
    <div className={className}>
      <div className={cn("md-rendu md-texte", compact && "md-compact line-clamp-2")} dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
