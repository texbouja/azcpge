"use client";

import { useEffect, useRef, useState } from "react";
import { HelpCircle } from "lucide-react";

/**
 * **Le « ? » d'un réglage** — ce que fait le réglage, en une ou deux lignes.
 * Au survol, le `title` ; au clic ou au toucher, la même phrase s'ouvre sous
 * l'icône : un téléphone n'a pas de survol. Fermé par défaut, l'écran ne
 * raconte rien.
 */
export function Aide({ texte }: { texte: string }) {
  const [ouverte, setOuverte] = useState(false);
  const ici = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!ouverte) return;
    const fermer = (e: PointerEvent) => {
      if (!ici.current?.contains(e.target as Node)) setOuverte(false);
    };
    document.addEventListener("pointerdown", fermer);
    return () => document.removeEventListener("pointerdown", fermer);
  }, [ouverte]);

  return (
    <span ref={ici} className="relative inline-flex">
      <button
        type="button"
        title={texte}
        aria-label={texte}
        aria-expanded={ouverte}
        onClick={() => setOuverte((o) => !o)}
        className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {ouverte && (
        <span role="note" className="absolute start-0 top-full z-20 mt-1 w-64 max-w-[calc(100vw-2rem)] rounded-md border border-border bg-popover p-2 text-xs font-normal text-popover-foreground shadow-md">
          {texte}
        </span>
      )}
    </span>
  );
}
