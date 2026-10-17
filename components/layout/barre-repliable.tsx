"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronsLeft, ChevronsRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * **La barre latérale qui se replie** (chantier 0.02.8) — le double chevron
 * du courrier, repris au SIS et au LMS : repliée, la barre ne garde que ses
 * icônes, et l'écran de travail prend la place.
 *
 * L'état est une commodité de qui regarde : il vit dans son navigateur, un
 * par module, et rien ne casse s'il manque.
 */
export type ModuleRepliable = "sis" | "lms" | "mur";

const cle = (module: ModuleRepliable) => `barre-repliee:${module}`;

export function useBarreRepliee(module: ModuleRepliable): [boolean, () => void] {
  const [repliee, setRepliee] = useState(false);
  useEffect(() => {
    try {
      setRepliee(localStorage.getItem(cle(module)) === "1");
    } catch {
      /* stockage indisponible : la barre reste dépliée */
    }
  }, [module]);
  const basculer = useCallback(() => {
    setRepliee((avant) => {
      try {
        localStorage.setItem(cle(module), avant ? "0" : "1");
      } catch {
        /* sans stockage, l'état vaut pour la visite */
      }
      return !avant;
    });
  }, [module]);
  return [repliee, basculer];
}

/** Le double chevron, en tête de la barre — celui du courrier. */
export function BoutonDeRepli({ repliee, onBasculer }: { repliee: boolean; onBasculer: () => void }) {
  const t = useTranslations("sidebar");
  return (
    <button
      type="button"
      onClick={onBasculer}
      title={repliee ? t("expand_tooltip") : t("collapse_tooltip")}
      aria-label={repliee ? t("expand_tooltip") : t("collapse_tooltip")}
      aria-expanded={!repliee}
      className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      {repliee ? <ChevronsRight className="w-4 h-4" /> : <ChevronsLeft className="w-4 h-4" />}
    </button>
  );
}

/**
 * **Les teintes des icônes**, celles des dossiers du courrier
 * (`ROLE_ICON_COLOR`) : une famille par section, pour qu'une barre repliée se
 * lise encore par groupes. Elles suivent le réglage du courrier
 * (`colorfulSidebarIcons`) : un seul interrupteur pour les trois modules.
 */
export const TEINTES = {
  bleu: { texte: "text-blue-600/80 dark:text-blue-400/80", fond: "bg-blue-500/15 text-blue-700 dark:text-blue-300" },
  violet: { texte: "text-violet-600/80 dark:text-violet-400/80", fond: "bg-violet-500/15 text-violet-700 dark:text-violet-300" },
  emeraude: { texte: "text-emerald-600/80 dark:text-emerald-400/80", fond: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  ambre: { texte: "text-amber-600/80 dark:text-amber-400/80", fond: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  rose: { texte: "text-rose-600/80 dark:text-rose-400/80", fond: "bg-rose-500/15 text-rose-700 dark:text-rose-300" },
  cyan: { texte: "text-cyan-600/80 dark:text-cyan-400/80", fond: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300" },
  orange: { texte: "text-orange-600/80 dark:text-orange-400/80", fond: "bg-orange-500/15 text-orange-700 dark:text-orange-300" },
  ardoise: { texte: "text-slate-500/80 dark:text-slate-400/80", fond: "bg-slate-500/15 text-slate-700 dark:text-slate-300" },
} as const;
export type Teinte = keyof typeof TEINTES;

/** La teinte neutre, quand le réglage est éteint. */
export const SANS_TEINTE = { texte: "", fond: "bg-muted text-foreground/80" };

/**
 * **Une entrée repliée** : l'icône seule, son nom au survol, l'entrée vue
 * marquée comme dépliée ; un repère (badge) devient un point.
 */
export function classeDEntreeRepliee(actif: boolean) {
  return cn(
    "relative mx-auto my-0.5 flex h-8 w-8 items-center justify-center rounded-md transition-colors",
    actif ? "bg-primary/10 ring-1 ring-primary/30" : "hover:bg-muted/60"
  );
}
