"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight, Loader2, Pencil, Plus } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { ModaleCohorte, type CohorteExistante, type ContexteModale } from "@/components/sis/modale-cohorte";

/**
 * **Les groupes** (chantier 0.14) — de colle, de TP, de simulation de
 * l'oral : des cohortes officielles, montrées par classe, une carte pliable
 * chacune, et par nature dans la carte. La direction les forme ; les autres
 * les lisent.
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

  const nomDe = new Map(etat.enseignants.map((p) => [p.id, p.nom]));
  // Une carte par classe qui a au moins un groupe ; un groupe qui croise deux
  // classes paraît dans chacune.
  const classes = etat.classes.filter((c) => etat.cohortes.some((k) => k.classeIds.includes(c.id)));
  const SECTIONS = ["colle", "tp", "simulation"] as const;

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

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4 space-y-2">
        {classes.length === 0 && <p className="text-sm text-muted-foreground">{t("cohortes_vide")}</p>}
        {classes.map((cl) => {
          const siens = etat.cohortes.filter((k) => k.classeIds.includes(cl.id));
          return (
            <details key={cl.id} className="group rounded-md border border-border">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-2 hover:bg-muted/40">
                <ChevronRight className="w-4 h-4 text-muted-foreground transition-transform group-open:rotate-90" />
                <span className="text-sm font-semibold">{cl.nom}</span>
                <span className="ms-auto flex gap-3 text-xs tabular-nums text-muted-foreground">
                  {SECTIONS.map((n) => {
                    const nb = siens.filter((k) => k.nature === n).length;
                    return nb ? (
                      <span key={n} title={t(`groupes_de_${n}`)}>
                        {t(`nature_${n}`)} {nb}
                      </span>
                    ) : null;
                  })}
                </span>
              </summary>
              <div className="space-y-3 border-t border-border px-3 py-2">
                {SECTIONS.map((n) => {
                  // G2 avant G10 : l'ordre naturel des noms.
                  const deLaNature = siens
                    .filter((k) => k.nature === n)
                    .sort((a, b) => a.nom.localeCompare(b.nom, "fr", { numeric: true }));
                  if (!deLaNature.length) return null;
                  const series = new Set(deLaNature.map((k) => k.serieId));
                  return (
                    <section key={n}>
                      <h3 className="mb-1 text-xs font-semibold">{t(`groupes_de_${n}`)}</h3>
                      <ul className="divide-y divide-border rounded-md border border-border">
                        {deLaNature.map((c) => {
                          const close = c.finLe < etat.aujourdhui;
                          return (
                            <li key={c.id} className={cn("flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-1.5 text-sm", close && "opacity-50")}>
                              <span className="w-16 font-medium">{c.nom}</span>
                              {series.size > 1 && <span className="text-xs text-muted-foreground">{c.serie}</span>}
                              <span className="text-xs tabular-nums text-muted-foreground">
                                {court(c.debutLe)} → {court(c.finLe)}
                              </span>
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
                    </section>
                  );
                })}
              </div>
            </details>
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
