"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface EntreeDeTitres {
  cle: string;
  texte: string;
  /** Le titre rendu, formules comprises — celui de la visionneuse ; à défaut, `texte`. */
  html?: string;
  niveau: number;
  actif: boolean;
  /** Une page d'un projet (0.32.15), et non un titre : elle se distingue. */
  fort?: boolean;
  /** Une page déclarée que le projet ne trouve pas : montrée, inerte. */
  absente?: boolean;
  /** À droite du titre : sa page, dans un PDF. */
  apres?: ReactNode;
  aller: () => void;
}

/**
 * **Une table des titres** (Sadik, 19 oct., comme ReadTheDocs) — un filet
 * vertical qui court sur la hauteur de la liste seule ; le titre où l'on
 * lit prend la couleur, et son tronçon du filet avec lui ; un long titre
 * passe à la ligne. La visionneuse et la liseuse PDF la partagent.
 */
export function ListeDeTitres({ entrees }: { entrees: EntreeDeTitres[] }) {
  const plusHaut = entrees.reduce((m, e) => Math.min(m, e.niveau), Infinity);
  return (
    <ul className="border-s border-border text-sm">
      {entrees.map((e) => (
        <li key={e.cle}>
          <button
            type="button"
            onClick={e.aller}
            disabled={e.absente}
            aria-current={e.actif ? "location" : undefined}
            style={{ paddingInlineStart: `${0.75 + (e.niveau - plusHaut) * 0.85}rem` }}
            className={cn(
              "-ms-px flex w-full items-baseline gap-2 border-s-2 py-1 pe-2 text-start transition-colors",
              e.actif ? "border-primary font-medium text-primary" : "border-transparent text-muted-foreground hover:border-muted-foreground/40 hover:text-foreground",
              e.fort && !e.actif && "font-medium text-foreground",
              e.absente && "cursor-default line-through opacity-60 hover:border-transparent"
            )}
          >
            {e.html ? <span className="min-w-0 flex-1 break-words" dangerouslySetInnerHTML={{ __html: e.html }} /> : <span className="min-w-0 flex-1 break-words">{e.texte}</span>}
            {e.apres}
          </button>
        </li>
      ))}
    </ul>
  );
}
