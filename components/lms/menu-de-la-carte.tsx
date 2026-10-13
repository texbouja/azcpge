"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Menu } from "lucide-react";
import { cn } from "@/lib/utils";

export interface EntreeDuMenu {
  cle: string;
  icone: ReactNode;
  libelle: string;
  geste: () => void;
  danger?: boolean;
}

/** **Le menu d'une carte** (0.34.3 ; le blog, 0.36) : un bouton ☰, ses entrées dessous ; un clic dehors ou Échap le referme. */
export function MenuDeLaCarte({ entrees }: { entrees: EntreeDuMenu[] }) {
  const t = useTranslations("lms");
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
  if (!entrees.length) return null;
  return (
    <div ref={cadre} className="relative -me-1 shrink-0">
      <button
        type="button"
        onClick={() => setOuvert((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={ouvert}
        title={t("annonce_menu")}
        aria-label={t("annonce_menu")}
        className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Menu className="w-4 h-4" />
      </button>
      {ouvert && (
        <div role="menu" className="absolute end-0 top-full z-30 mt-1 min-w-[10rem] rounded-md border border-border bg-background p-1 shadow-lg">
          {entrees.map((e) => (
            <button
              key={e.cle}
              type="button"
              role="menuitem"
              onClick={() => {
                setOuvert(false);
                e.geste();
              }}
              className={cn("flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted", e.danger && "text-red-600 dark:text-red-400")}
            >
              {e.icone}
              {e.libelle}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
