"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight, Loader2, Pencil, Plus, Upload, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { FormulaireCohorte, type CohorteExistante, type ContexteFormulaire } from "@/components/sis/formulaire-cohorte";
import { ImportFichier } from "@/components/import/import-fichier";
import { Superposition } from "@/components/sis/superposition";
import { IMPORT_GROUPES } from "@/lib/import/declarations";

/**
 * **Les groupes** (chantier 0.14) — de colle, de TP, de simulation de
 * l'oral : des cohortes officielles, une section par nature, et dans chacune
 * une carte pliable par classe (Sadik, 27 sept.). La direction les forme ;
 * les autres les lisent.
 */
interface Etat extends Omit<ContexteFormulaire, "finDeLAnnee"> {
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
  /**
   * **L'import**, en deux temps (Sadik, 27 sept.) : l'intitulé et la nature
   * d'abord ; le fichier ensuite, par le chemin commun des imports.
   */
  const [importer, setImporter] = useState<{ intitule: string; nature: string; pret: boolean } | null>(null);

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
            onClick={() => setImporter({ intitule: "", nature: "colle", pret: false })}
            className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted"
          >
            <Upload className="w-4 h-4" />
            {t("importer")}
          </button>
        )}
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
        {classes.length === 0 && <p className="text-sm text-muted-foreground">{t("cohortes_vide")}</p>}
        {SECTIONS.map((n) => {
          const deLaNature = etat.cohortes.filter((k) => k.nature === n);
          if (!deLaNature.length) return null;
          const siennes = classes.filter((cl) => deLaNature.some((k) => k.classeIds.includes(cl.id)));
          return (
            <section key={n} className="space-y-2">
              <h3 className="text-sm font-semibold">{t(`groupes_de_${n}`)}</h3>
              {siennes.map((cl) => {
                // G2 avant G10 : l'ordre naturel des noms.
                const groupes = deLaNature
                  .filter((k) => k.classeIds.includes(cl.id))
                  .sort((a, b) => a.nom.localeCompare(b.nom, "fr", { numeric: true }));
                const series = new Set(groupes.map((k) => k.serieId));
                return (
                  <details key={cl.id} className="group rounded-md border border-border">
                    <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-2 hover:bg-muted/40">
                      <ChevronRight className="w-4 h-4 text-muted-foreground transition-transform group-open:rotate-90" />
                      <span className="text-sm font-semibold">{cl.nom}</span>
                      <span className="ms-auto text-xs tabular-nums text-muted-foreground">{groupes.length}</span>
                    </summary>
                    <ul className="divide-y divide-border border-t border-border">
                      {groupes.map((c) => {
                        const close = c.finLe < etat.aujourdhui;
                        return (
                          <li key={c.id} className={cn("flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-1.5 text-sm", close && "opacity-50")}>
                            <span className="w-16 font-medium">{c.nom}</span>
                            {series.size > 1 && <span className="text-xs text-muted-foreground">{c.serie}</span>}
                            <span className="text-xs tabular-nums text-muted-foreground">
                              {court(c.debutLe)} → {court(c.finLe)}
                            </span>
                            <span className="text-xs tabular-nums text-muted-foreground">{t("cohorte_eleves_n", { n: c.membres.length })}</span>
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
                  </details>
                );
              })}
            </section>
          );
        })}
      </div>
      {importer && (
        <Superposition>
          <div className={cn("w-full max-h-full overflow-y-auto rounded-lg border border-border bg-background shadow-lg", importer.pret ? "max-w-3xl" : "max-w-md")}>
            <header className="flex items-center border-b border-border px-4 py-3">
              <h2 className="text-base font-semibold">
                {t("importer")}
                {importer.pret && (
                  <span className="ms-2 text-sm font-normal text-muted-foreground">
                    {t(`groupes_de_${importer.nature}`)}
                    {importer.intitule && <> · {importer.intitule}</>}
                  </span>
                )}
              </h2>
              <button onClick={() => setImporter(null)} className="ms-auto rounded p-1 hover:bg-muted" aria-label={t("fermer")}>
                <X className="w-4 h-4" />
              </button>
            </header>
            {importer.pret ? (
              <div className="p-4">
                <ImportFichier
                  declaration={IMPORT_GROUPES}
                  action="groupes"
                  parametres={{ nature: importer.nature, intitule: importer.intitule }}
                  onEnregistre={() => charger()}
                />
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setImporter({ ...importer, pret: true });
                }}
                className="space-y-3 p-4"
              >
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground" title={t("groupes_intitule_aide")}>
                    {t("champ_intitule")}
                  </span>
                  <input
                    value={importer.intitule}
                    onChange={(e) => setImporter({ ...importer, intitule: e.target.value })}
                    maxLength={80}
                    className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("champ_nature")}</span>
                  <select
                    value={importer.nature}
                    onChange={(e) => setImporter({ ...importer, nature: e.target.value })}
                    className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                  >
                    {SECTIONS.map((n) => (
                      <option key={n} value={n}>
                        {t(`groupes_de_${n}`)}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setImporter(null)} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
                    {t("annuler")}
                  </button>
                  <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
                    {t("continuer")}
                  </button>
                </div>
              </form>
            )}
          </div>
        </Superposition>
      )}

      {edite && (
        <FormulaireCohorte
          mode="officielle"
          adresse="/api/sis/cohortes"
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
