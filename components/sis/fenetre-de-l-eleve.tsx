"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, X } from "lucide-react";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { CarteEleve, grillesRetenues, type FicheEleve, type Grille } from "@/components/sis/classes";

/**
 * **La carte d'un élève, en fenêtre** (chantier 0.04.10) — celle de *Relevés
 * de l'écrit › Par élève*, ouverte d'un clic sur son nom dans *Mes colles* et
 * *Mes simulations*. Fermée, on retrouve l'écran où l'on était.
 */
interface Carte {
  classe: { nom: string };
  niveau: string;
  filiere: string | null;
  grilles: Grille[];
  fiche: FicheEleve;
}

export function FenetreDeLEleve({ personneId, onFerme }: { personneId: string; onFerme: () => void }) {
  const t = useTranslations("sis");
  const ref = useFocusTrap({ isActive: true, onEscape: onFerme, restoreFocus: true });
  const [carte, setCarte] = useState<Carte | "erreur" | null>(null);

  useEffect(() => {
    let vivant = true;
    (async () => {
      const r = await apiFetch(`/api/sis/releves/eleves/${personneId}`, { headers: getActiveAccountSlotHeaders() });
      if (!vivant) return;
      setCarte(r.ok ? ((await r.json()) as Carte) : "erreur");
    })().catch(() => vivant && setCarte("erreur"));
    return () => {
      vivant = false;
    };
  }, [personneId]);

  useEffect(() => {
    const dehors = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onFerme();
    };
    document.addEventListener("mousedown", dehors);
    return () => document.removeEventListener("mousedown", dehors);
  }, [onFerme, ref]);

  // La grille de coefficients choisie dans *Par élève*, la même ici.
  const grille =
    carte && carte !== "erreur" && carte.filiere
      ? ((voulue) => (voulue === "" ? null : (carte.grilles.find((g) => g.id === voulue) ?? carte.grilles.find((g) => g.parDefaut) ?? null)))(grillesRetenues()[carte.filiere])
      : null;

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-[1px] sm:items-center">
      <div ref={ref} role="dialog" aria-modal="true" aria-label={carte && carte !== "erreur" ? carte.fiche.eleve : t("ecran_releves_ecrit")} className="w-full max-w-2xl rounded-lg border border-border bg-background p-3 shadow-xl">
        <div className="flex items-center justify-between gap-2 pb-2">
          <span className="text-sm text-muted-foreground">{carte && carte !== "erreur" ? carte.classe.nom : ""}</span>
          <button type="button" onClick={onFerme} aria-label={t("fermer")} title={t("fermer")} className="rounded-md p-1.5 hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
        {carte === null ? (
          <Loader2 className="mx-auto my-6 h-5 w-5 animate-spin text-muted-foreground" />
        ) : carte === "erreur" ? (
          <p role="alert" className="p-3 text-sm text-destructive">{t("erreur_indisponible")}</p>
        ) : (
          <CarteEleve fiche={carte.fiche} grille={grille} niveau={carte.niveau} ouverteParDefaut />
        )}
      </div>
    </div>
  );
}
