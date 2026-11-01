"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { useNaturesDuTemps } from "@/hooks/use-natures-du-temps";
import { jourDecale } from "@/lib/sis/recurrence";
import { useEtatFacultatifDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **Ma semaine** (chantier 0.22, lot 3.1) — ce que le professeur assure :
 * cours, préparations, colles, DS, conseils. Une projection de l'emploi du
 * temps et de l'Agenda, réduite à la semaine et à ce qui le concerne. Les
 * heures sont murales et se lisent au caractère.
 */
interface Intervention {
  debut: string;
  fin: string;
  nature: string;
  matiere: string | null;
  libelle: string | null;
  classes: string[];
  groupe: string | null;
  salle: string | null;
  remplace: boolean;
}

interface Semaine {
  lundi: string;
  aujourdhui: string;
  aUneFiche: boolean;
  jours: Array<{ jour: string; interventions: Intervention[] }>;
}

const JOURS = ["jour_lundi", "jour_mardi", "jour_mercredi", "jour_jeudi", "jour_vendredi", "jour_samedi", "jour_dimanche"];
const court = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

export function MaSemaine() {
  const t = useTranslations("sis");
  // Les mots des natures, ceux de la direction (0.03.10).
  const { libelle: libelleDeLaNature } = useNaturesDuTemps();
  const [du, setDu] = useEtatFacultatifDeLEcran("du");
  const [semaine, setSemaine] = useState<Semaine | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let vivant = true;
    (async () => {
      setErreur(null);
      try {
        const r = await apiFetch(`/api/sis/ma-semaine${du ? `?du=${du}` : ""}`, { headers: getActiveAccountSlotHeaders() });
        if (!vivant) return;
        if (!r.ok) {
          setErreur(r.status === 404 ? "sans_acces" : "indisponible");
          return;
        }
        setSemaine((await r.json()) as Semaine);
      } catch {
        if (vivant) setErreur("indisponible");
      }
    })();
    return () => {
      vivant = false;
    };
  }, [du]);

  const aller = (jours: number) => semaine && setDu(jourDecale(semaine.lundi, jours));
  const occupes = semaine?.jours.filter((j) => j.interventions.length > 0) ?? [];

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <h2 className="me-auto text-base font-semibold">{t("ecran_ma_semaine")}</h2>
        {semaine && (
          <div className="flex items-center gap-1">
            <button
              onClick={() => aller(-7)}
              title={t("semaine_precedente")}
              aria-label={t("semaine_precedente")}
              className="rounded-md border border-border p-1.5 hover:bg-muted"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setDu(semaine.aujourdhui)}
              title={t("ma_semaine_courante")}
              className="rounded-md px-2 py-1 text-sm tabular-nums hover:bg-muted"
            >
              {court(semaine.lundi)} → {court(jourDecale(semaine.lundi, 6))}
            </button>
            <button
              onClick={() => aller(7)}
              title={t("semaine_suivante")}
              aria-label={t("semaine_suivante")}
              className="rounded-md border border-border p-1.5 hover:bg-muted"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4">
        {erreur ? (
          <p role="alert" className="text-sm text-muted-foreground">
            {t(erreur === "sans_acces" ? "ma_semaine_vide" : "indisponible")}
          </p>
        ) : !semaine ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : occupes.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("ma_semaine_vide")}</p>
        ) : (
          <div className="space-y-4">
            {occupes.map((j, rang) => {
              const index = semaine.jours.indexOf(j);
              const aujourdhui = j.jour === semaine.aujourdhui;
              return (
                <section key={j.jour} className={cn(rang > 0 && "border-t border-border pt-3")}>
                  <h3 className={cn("mb-1.5 text-sm font-semibold", aujourdhui && "text-primary")}>
                    {t(JOURS[index])} <span className="font-normal tabular-nums text-muted-foreground">{court(j.jour)}</span>
                  </h3>
                  <ul className="space-y-1">
                    {j.interventions.map((i, k) => (
                      <li key={k} className="grid grid-cols-[6.5rem_1fr] gap-x-3 text-sm">
                        <span className="tabular-nums text-muted-foreground">
                          {i.debut}–{i.fin}
                        </span>
                        <span className="min-w-0">
                          <span className="font-medium">{i.matiere ?? i.libelle ?? libelleDeLaNature(i.nature)}</span>
                          <span className="text-muted-foreground">
                            {/* Sans matière ni libellé, la nature est déjà le titre : le TIPE (0.90). */}
                            {(i.matiere ?? i.libelle) && <> · {libelleDeLaNature(i.nature)}</>}
                            {i.classes.length > 0 && <> · {i.classes.join(", ")}</>}
                            {i.groupe && <> · {i.groupe}</>}
                            {/* Une classe dans sa salle : le nom se dirait deux fois. */}
                            {i.salle && !i.classes.includes(i.salle) && <> · {i.salle}</>}
                          </span>
                          {i.remplace && (
                            <span className="ms-1.5 rounded bg-muted px-1 text-xs text-muted-foreground">{t("ma_semaine_remplace")}</span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
