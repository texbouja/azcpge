"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/**
 * **Le fil d'un cours ou d'un espace commun** — les catégories en tête, en
 * filtres, puis les publications. La coque (lot 4) pose le fil ; les
 * publications arrivent avec les lots suivants.
 */
export interface LmsCoursProps {
  titre: string;
  categories: Array<{ id: string; nom: string }>;
}

export function LmsCours({ titre, categories }: LmsCoursProps) {
  const t = useTranslations("lms");
  const [filtre, setFiltre] = useState<string | null>(null);

  const puce = (id: string | null, libelle: string) => (
    <button
      key={id ?? "tout"}
      type="button"
      aria-pressed={filtre === id}
      onClick={() => setFiltre(id)}
      className={cn(
        "px-3 py-1 rounded-full text-sm border transition-colors whitespace-nowrap",
        filtre === id
          ? "bg-primary text-primary-foreground border-primary"
          : "border-border text-muted-foreground hover:bg-muted/40 hover:text-foreground"
      )}
    >
      {libelle}
    </button>
  );

  return (
    <div className="max-w-4xl mx-auto px-4 py-4 space-y-4">
      <h2 className="hidden md:block text-lg font-semibold">{titre}</h2>

      <div role="toolbar" aria-label={t("categories")} className="flex gap-2 overflow-x-auto pb-1">
        {puce(null, t("toutes"))}
        {categories.map((c) => puce(c.id, c.nom))}
      </div>

      <p className="text-sm text-muted-foreground py-8 text-center">{t("aucune_publication")}</p>
    </div>
  );
}
