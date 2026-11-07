"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { EtatDEnregistrement } from "@/hooks/use-enregistrement-auto";

/** **Où en est l'enregistrement** : une donnée, au pied de la fenêtre ; *non publié* quand la version en édition attend. */
export function EtatDEnregistrementAffiche({ etat, nonPublie, titreLocal, className }: { etat: EtatDEnregistrement; nonPublie?: boolean; titreLocal?: string; className?: string }) {
  const t = useTranslations("lms");
  if (!etat && !nonPublie) return null;
  return (
    <span className={cn("self-center text-xs", etat === "echec" ? "text-red-500" : "text-muted-foreground", className)} title={etat === "local" ? titreLocal : undefined}>
      {etat && t(`sauve_${etat}`)}
      {nonPublie && etat !== "attente" && etat !== "en_cours" && `${etat ? " · " : ""}${t("non_publie")}`}
    </span>
  );
}
