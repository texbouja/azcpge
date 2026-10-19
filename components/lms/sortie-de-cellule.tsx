"use client";

import type { Sortie } from "@/lib/lms/execution";
import { cn } from "@/lib/utils";

/**
 * **Une sortie de cellule** (chantier 0.70.1) — une donnée venue de la page
 * d'exécution, mise en forme ici : jamais de HTML inséré tel quel.
 */
export function SortieDeCellule({ sortie }: { sortie: Sortie }) {
  const erreur = sortie.genre === "erreur" || sortie.genre === "erreur-flux";
  return <pre className={cn("overflow-x-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed", erreur && "text-destructive")}>{sortie.texte}</pre>;
}
