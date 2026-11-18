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
  return <div className={cn("md-rendu", compact && "md-compact line-clamp-2", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
