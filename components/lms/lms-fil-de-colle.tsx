"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, MessageSquare } from "lucide-react";
import { Fil, type EtatDuFil } from "@/components/fils/fil";
import { cn } from "@/lib/utils";

/**
 * **Le fil d'une colle, côté élève** (chantier 0.22.2, lot 5) — replié sous
 * la colle ; déplié, ses messages et de quoi écrire au colleur.
 */
export function LmsFilDeColle({ seanceId }: { seanceId: string }) {
  const t = useTranslations("lms");
  const [ouvert, setOuvert] = useState(false);
  const [nombre, setNombre] = useState<number | null>(null);
  return (
    <div className="basis-full pt-1">
      <button type="button" onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <MessageSquare className="w-3.5 h-3.5" />
        {t("fil_de_colle")}
        {nombre ? <span className="tabular-nums">({nombre})</span> : null}
        <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", !ouvert && "-rotate-90")} />
      </button>
      {ouvert && (
        <div className="mt-2">
          <Fil adresse={`/api/lms/colles/fil/${encodeURIComponent(seanceId)}`} onChange={(e: EtatDuFil) => setNombre(e.messages.length)} />
        </div>
      )}
    </div>
  );
}
