"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * **Ce qu'on regarde dans un relevé** (chantier 0.04.11, Sadik, 17 nov. 2026)
 * — les mêmes choix dans *Relevés de l'écrit* et *Relevés de colles* : les
 * classes en boutons qu'on ajoute à la sélection, comme *Par élève* ; les
 * matières dans une liste à cases, pour en cumuler plusieurs.
 */

/** Les classes, en boutons ; *Toutes* les coche d'un geste. */
export function ChoixDesClasses({
  classes,
  cochees,
  onCocher,
}: {
  classes: Array<{ id: string; nom: string; effectif?: number }>;
  cochees: string[];
  onCocher: (ids: string[]) => void;
}) {
  const t = useTranslations("sis");
  if (classes.length < 2) return null;
  const toutes = cochees.length === classes.length;
  return (
    <div className="flex flex-wrap gap-1.5">
      <button
        type="button"
        aria-pressed={toutes}
        onClick={() => onCocher(toutes ? classes.slice(0, 1).map((c) => c.id) : classes.map((c) => c.id))}
        className={cn("rounded-full border px-3 py-1 text-xs", toutes ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted")}
      >
        {t("classes_toutes")}
      </button>
      {classes.map((c) => {
        const cochee = cochees.includes(c.id);
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={cochee}
            onClick={() => onCocher(cochee ? cochees.filter((x) => x !== c.id) : [...cochees, c.id])}
            className={cn(
              "rounded-full border px-3 py-1 text-xs tabular-nums",
              cochee ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted"
            )}
          >
            {c.nom}
            {c.effectif !== undefined && <span className="ms-1.5 opacity-70">{c.effectif}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Les matières, dans une liste à cases ; aucune cochée : toutes. */
export function ChoixDesMatieres({
  matieres,
  cochees,
  onCocher,
}: {
  matieres: Array<{ id: string; nom: string }>;
  cochees: string[];
  onCocher: (ids: string[]) => void;
}) {
  const t = useTranslations("sis");
  const [ouvert, setOuvert] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOuvert(false);
    };
    document.addEventListener("mousedown", dehors);
    return () => document.removeEventListener("mousedown", dehors);
  }, [ouvert]);

  if (matieres.length < 2) return matieres.length === 1 ? <span className="px-1 text-sm font-medium">{matieres[0].nom}</span> : null;
  const retenues = matieres.filter((m) => cochees.includes(m.id));
  const libelle = retenues.length === 0 || retenues.length === matieres.length ? t("filtre_toutes_matieres") : retenues.length === 1 ? retenues[0].nom : t("releves_matieres_n", { n: retenues.length });

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={ouvert}
        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1.5 text-sm"
      >
        {libelle}
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
      </button>
      {ouvert && (
        <div role="listbox" aria-multiselectable="true" className="absolute start-0 top-full z-40 mt-1 max-h-72 w-64 overflow-y-auto rounded-md border border-border bg-background py-1 shadow-lg">
          {matieres.map((m) => {
            const cochee = cochees.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                role="option"
                aria-selected={cochee}
                onClick={() => onCocher(cochee ? cochees.filter((x) => x !== m.id) : [...cochees, m.id])}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-sm hover:bg-muted"
              >
                <span className={cn("flex h-4 w-4 flex-none items-center justify-center rounded border", cochee ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                  {cochee && <Check className="h-3 w-3" />}
                </span>
                {m.nom}
              </button>
            );
          })}
          {cochees.length > 0 && (
            <button type="button" onClick={() => onCocher([])} className="mt-1 w-full border-t border-border px-3 py-1.5 text-start text-xs text-muted-foreground hover:bg-muted">
              {t("filtre_toutes_matieres")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
