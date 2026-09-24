"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, MoreVertical } from "lucide-react";
import { KEYWORD_PALETTE } from "@/stores/settings-store";
import { cn } from "@/lib/utils";
import type { Categorie } from "@/components/lms/types";

/**
 * **Le signe d'une catégorie** : un disque de la couleur que l'administration
 * lui a donnée — la palette des étiquettes de Mail —, portant son nom court.
 * Le nom entier est dans l'infobulle.
 */
export function DisqueCategorie({ categorie, petit }: { categorie: Categorie; petit?: boolean }) {
  const couleur = KEYWORD_PALETTE[categorie.couleur ?? ""] ?? KEYWORD_PALETTE.gray;
  return (
    <span
      title={categorie.nom}
      className={cn(
        "inline-flex flex-shrink-0 items-center justify-center rounded-full font-semibold text-white leading-none",
        couleur.dot,
        petit ? "w-6 h-6 text-[9px]" : "w-8 h-8 text-[11px]"
      )}
    >
      {categorie.abrege ?? categorie.nom.slice(0, 3)}
    </span>
  );
}

/**
 * **Le filtre des catégories, derrière trois points** : il ne prend pas de
 * hauteur au fil. Un clic l'ouvre, un clic ailleurs le referme ; la catégorie
 * choisie se montre à la place des points.
 */
export function MenuCategories({
  categories,
  filtre,
  onChoisir,
}: {
  categories: Categorie[];
  filtre: string | null;
  onChoisir: (id: string | null) => void;
}) {
  const t = useTranslations("lms");
  const [ouvert, setOuvert] = useState(false);
  const cadre = useRef<HTMLDivElement>(null);
  const active = categories.find((c) => c.id === filtre);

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

  const choisir = (id: string | null) => {
    onChoisir(id);
    setOuvert(false);
  };

  return (
    <div ref={cadre} className="relative flex-shrink-0">
      <button
        type="button"
        onClick={() => setOuvert((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={ouvert}
        title={active ? active.nom : t("categories")}
        className="flex h-9 w-9 items-center justify-center rounded-md border border-border hover:bg-muted"
      >
        {active ? <DisqueCategorie categorie={active} petit /> : <MoreVertical className="w-4 h-4" />}
      </button>

      {ouvert && (
        <div role="menu" className="absolute end-0 top-full z-30 mt-1 flex flex-col gap-1 rounded-md border border-border bg-background p-1 shadow-lg">
          <button
            type="button"
            role="menuitemradio"
            aria-checked={filtre === null}
            onClick={() => choisir(null)}
            title={t("toutes")}
            className={cn("flex items-center justify-center rounded-md p-1 hover:bg-muted", filtre === null && "bg-muted")}
          >
            <span className="inline-flex w-8 h-8 items-center justify-center rounded-full border border-border">
              <Check className={cn("w-4 h-4", filtre === null ? "opacity-100" : "opacity-30")} />
            </span>
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              role="menuitemradio"
              aria-checked={filtre === c.id}
              onClick={() => choisir(c.id)}
              className={cn("flex items-center justify-center rounded-md p-1 hover:bg-muted", filtre === c.id && "bg-muted")}
            >
              <DisqueCategorie categorie={c} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
