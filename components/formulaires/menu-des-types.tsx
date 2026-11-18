"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { TYPES_ADMIS, type TypeDeQuestion } from "@/lib/formulaires/questions";
import { cn } from "@/lib/utils";

/**
 * **Le menu des types de question** (0.68.1) — un bouton, et la liste des
 * types dessous ; choisir un type fait le geste (ajouter, insérer avant,
 * insérer après). Un clic dehors ou Échap le referme, comme le menu d'une
 * carte (`MenuDeLaCarte`).
 */
export function MenuDesTypes({ icone, libelle, avecLibelle = false, onChoisir, className }: { icone: ReactNode; libelle: string; avecLibelle?: boolean; onChoisir: (type: TypeDeQuestion) => void; className?: string }) {
  const t = useTranslations("formulaires");
  const [ouvert, setOuvert] = useState(false);
  const cadre = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: MouseEvent | TouchEvent) => {
      if (cadre.current && !cadre.current.contains(e.target as Node)) setOuvert(false);
    };
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setOuvert(false);
    document.addEventListener("mousedown", dehors);
    document.addEventListener("touchstart", dehors);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("mousedown", dehors);
      document.removeEventListener("touchstart", dehors);
      document.removeEventListener("keydown", echap);
    };
  }, [ouvert]);
  return (
    <div ref={cadre} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOuvert((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={ouvert}
        title={libelle}
        aria-label={libelle}
        className={cn("inline-flex items-center gap-1 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground", avecLibelle && "px-2 text-sm", className)}
      >
        {icone}
        {avecLibelle && <span>{libelle}</span>}
      </button>
      {ouvert && (
        <div role="menu" aria-label={libelle} className="absolute end-0 top-full z-30 mt-1 min-w-[11rem] rounded-md border border-border bg-background p-1 shadow-lg">
          {TYPES_ADMIS.map((ty) => (
            <button
              key={ty}
              type="button"
              role="menuitem"
              onClick={() => {
                setOuvert(false);
                onChoisir(ty);
              }}
              className="flex w-full items-center rounded px-2 py-1.5 text-start text-sm hover:bg-muted"
            >
              {t(`type_${ty}`)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
