"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarPlus, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";

/**
 * **L'agenda — les périodes de l'année.**
 *
 * Il porte ce que la grille ne sait pas porter : ce qui a une durée mais pas
 * de récurrence. Un trimestre, des vacances, un concours blanc sur trois
 * jours, un conseil. La liste se lit dans l'ordre des dates, parce que c'est
 * l'ordre dans lequel l'année arrive.
 *
 * **Deux états, et la différence se voit.** *Planifiée* : la période n'existe
 * que dans cet écran. *Intégrée* : ses séances sont dans les emplois du temps
 * et les feuilles d'appel. Le passage de l'un à l'autre est un geste distinct
 * de l'enregistrement — on ne publie pas en sauvegardant un formulaire, parce
 * que publier fait sonner deux cents téléphones.
 */
interface Periode {
  id: string;
  annee: string;
  libelle: string;
  type: string;
  debutLe: string;
  finLe: string;
  heureDebut: string;
  heureFin: string;
  etat: string;
  classes: Array<string | null>;
}

export function Agenda() {
  const t = useTranslations("sis");
  const [periodes, setPeriodes] = useState<Periode[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [peutEcrire, setPeutEcrire] = useState(false);

  useEffect(() => {
    let vivant = true;

    (async () => {
      try {
        const r = await apiFetch("/api/sis/periodes", { headers: getActiveAccountSlotHeaders() });
        if (!vivant) return;
        if (!r.ok) {
          setErreur(r.status === 404 ? "sans_acces" : "indisponible");
          return;
        }
        const corps = (await r.json()) as { periodes: Periode[]; peutEcrire?: boolean };
        setPeriodes(corps.periodes ?? []);
        setPeutEcrire(!!corps.peutEcrire);
      } catch {
        if (vivant) setErreur("indisponible");
      }
    })();

    return () => {
      vivant = false;
    };
  }, []);

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <h2 className="text-base font-semibold me-auto">
          <span className="hidden sm:inline">{t("ecran_agenda")}</span>
          {periodes && <span className="text-sm font-normal text-muted-foreground sm:ms-2">{periodes.length}</span>}
        </h2>
      </div>

      <div className="flex-1 min-h-0 overflow-auto p-4">
        {erreur ? (
          <Vide message={erreur === "sans_acces" ? t("agenda_vide") : t("indisponible")} />
        ) : periodes === null ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : periodes.length === 0 ? (
          <Vide message={t("agenda_vide")} />
        ) : (
          <ul className="space-y-2">
            {periodes.map((p) => (
              <li key={p.id} className="rounded-md border border-border px-3 py-2.5">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-medium">{p.libelle}</span>
                  <span className="text-xs text-muted-foreground">{t(`periode_${p.type}`)}</span>
                  <span
                    className={cn(
                      "ms-auto text-xs",
                      p.etat === "integree" ? "text-primary font-medium" : "text-muted-foreground"
                    )}
                  >
                    {t(`periode_etat_${p.etat}`)}
                  </span>
                </div>
                <div className="mt-1 text-sm text-muted-foreground tabular-nums">
                  {p.debutLe} → {p.finLe} · {p.heureDebut}–{p.heureFin}
                </div>
                {p.classes.length > 0 && (
                  <div className="mt-1 text-xs text-muted-foreground">{p.classes.filter(Boolean).join(", ")}</div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {peutEcrire && periodes && (
        <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">{t("agenda_integration_aide")}</p>
      )}
    </div>
  );
}

function Vide({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <CalendarPlus className="w-10 h-10 text-muted-foreground" aria-hidden />
      <p className="text-sm text-muted-foreground max-w-sm">{message}</p>
    </div>
  );
}
