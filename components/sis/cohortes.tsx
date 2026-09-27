"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Pencil, Plus } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { ModaleCohorte, type CohorteExistante, type ContexteModale } from "@/components/sis/modale-cohorte";

/**
 * **Les cohortes officielles** (chantier 0.14, lot 1) — colle, simulation de
 * l'oral, TP —, par nature puis par série. La direction les forme ; le staff
 * les lit.
 */
interface Etat extends Omit<ContexteModale, "finDeLAnnee"> {
  annee: string;
  cohortes: Array<CohorteExistante & { serie: string }>;
  peutEcrire: boolean;
}

const court = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

export function Cohortes() {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [edite, setEdite] = useState<{ cohorte: CohorteExistante | null } | null>(null);

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch("/api/sis/cohortes", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) {
        setErreur(r.status === 404 ? "sans_acces" : "indisponible");
        return;
      }
      setEtat((await r.json()) as Etat);
    } catch {
      setErreur("indisponible");
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  if (erreur) return <p className="px-4 pt-4 text-sm text-muted-foreground">{t(erreur === "sans_acces" ? "cohortes_vide" : "indisponible")}</p>;
  if (!etat)
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );

  const nomDeClasse = new Map(etat.classes.map((c) => [c.id, c.nom]));
  const nomDe = new Map(etat.enseignants.map((p) => [p.id, p.nom]));
  const natures = etat.natures.filter((n) => etat.cohortes.some((c) => c.nature === n.id));

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <h2 className="me-auto text-base font-semibold">
          {t("ecran_cohortes")} <span className="text-xs font-normal tabular-nums text-muted-foreground">{etat.annee}</span>
        </h2>
        {etat.peutEcrire && (
          <button
            onClick={() => setEdite({ cohorte: null })}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
          >
            <Plus className="w-4 h-4" />
            {t("cohorte_nouvelle")}
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4 space-y-5">
        {natures.length === 0 && <p className="text-sm text-muted-foreground">{t("cohortes_vide")}</p>}
        {natures.map((n) => {
          const deLaNature = etat.cohortes.filter((c) => c.nature === n.id);
          const series = [...new Map(deLaNature.map((c) => [c.serieId, c.serie])).entries()];
          return (
            <section key={n.id} className="space-y-2">
              <h3 className="text-sm font-semibold">{t(`nature_${n.id}`)}</h3>
              {series.map(([serieId, libelle]) => (
                <div key={serieId} className="rounded-md border border-border">
                  <div className="border-b border-border bg-muted/40 px-3 py-1.5 text-xs font-medium">{libelle}</div>
                  <ul className="divide-y divide-border">
                    {deLaNature
                      .filter((c) => c.serieId === serieId)
                      .map((c) => {
                        const close = c.finLe < etat.aujourdhui;
                        return (
                          <li key={c.id} className={cn("flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-1.5 text-sm", close && "opacity-50")}>
                            <span className="w-24 font-medium">{c.nom}</span>
                            <span className="text-xs tabular-nums text-muted-foreground">
                              {court(c.debutLe)} → {court(c.finLe)}
                            </span>
                            <span className="text-xs text-muted-foreground">{c.classeIds.map((id) => nomDeClasse.get(id)).join(", ")}</span>
                            <span className="text-xs tabular-nums text-muted-foreground">{t("cohorte_eleves_n", { n: c.membres.length })}</span>
                            <span className="min-w-0 truncate text-xs text-muted-foreground">
                              {c.animateurs.map((id) => nomDe.get(id)).join(", ")}
                            </span>
                            {etat.peutEcrire && (
                              <button
                                onClick={() => setEdite({ cohorte: c })}
                                title={t("editer")}
                                aria-label={t("editer")}
                                className="ms-auto rounded-md border border-border p-1 hover:bg-muted"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </li>
                        );
                      })}
                  </ul>
                </div>
              ))}
            </section>
          );
        })}
      </div>

      {edite && (
        <ModaleCohorte
          cohorte={edite.cohorte}
          contexte={{ ...etat, finDeLAnnee: `${etat.annee.slice(5, 9)}-06-30` }}
          onFerme={() => setEdite(null)}
          onEcrite={() => {
            setEdite(null);
            charger();
          }}
        />
      )}
    </div>
  );
}
