"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { normaliser } from "@/lib/lms/recherche-programme";

/**
 * **Un seul champ de filtre, à critères cumulables** (chantier 0.26 ; rendu
 * commun en 0.22.2) — on tape, on choisit une valeur ; deux critères
 * différents se cumulent, deux valeurs d'un même critère s'additionnent.
 * L'écran donne les valeurs possibles et le nom de chaque critère.
 */
export interface Filtre<C extends string = string> {
  critere: C;
  valeur: string;
}

/** Deux critères différents se cumulent ; deux valeurs d'un même critère s'additionnent. Pur. */
export function retenuPar<C extends string>(valeursDe: (critere: C) => string[], filtres: Filtre<C>[]): boolean {
  const parCritere = new Map<C, string[]>();
  for (const f of filtres) parCritere.set(f.critere, [...(parCritere.get(f.critere) ?? []), f.valeur]);
  return [...parCritere].every(([critere, valeurs]) => valeursDe(critere).some((v) => valeurs.includes(v)));
}

export function ChampDeFiltres<C extends string>({
  valeurs,
  filtres,
  onChange,
  libelle,
  indication,
  libre,
}: {
  valeurs: Filtre<C>[];
  filtres: Filtre<C>[];
  onChange: (f: Filtre<C>[]) => void;
  libelle: (critere: C) => string;
  /** Ce que le champ vide dit chercher ; celui de *Publications* par défaut. */
  indication?: string;
  /** Le critère qui reçoit la frappe telle quelle, proposée en dernier. */
  libre?: C;
}) {
  const t = useTranslations("lms");
  const [frappe, setFrappe] = useState("");
  const [actif, setActif] = useState(0);
  const [ouvert, setOuvert] = useState(false);

  const propositions = useMemo(() => {
    const f = normaliser(frappe);
    if (!f) return [];
    const retenues = valeurs
      .filter((v) => !filtres.some((x) => x.critere === v.critere && x.valeur === v.valeur))
      .filter((v) => normaliser(v.valeur).split(" ").some((mot) => mot.startsWith(f)) || normaliser(v.valeur).startsWith(f))
      .slice(0, 8);
    const texte = frappe.trim();
    if (libre && texte && !filtres.some((x) => x.critere === libre && x.valeur === texte)) return [...retenues, { critere: libre, valeur: texte }];
    return retenues;
  }, [frappe, valeurs, filtres, libre]);

  const ajouter = (v: Filtre<C>) => {
    onChange([...filtres, v]);
    setFrappe("");
    setActif(0);
  };

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1.5">
        {filtres.map((f, i) => (
          <span key={`${f.critere}|${f.valeur}`} className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-sm">
            <span className="text-xs text-muted-foreground">{libelle(f.critere)}</span>
            {f.valeur}
            <button type="button" onClick={() => onChange(filtres.filter((_, j) => j !== i))} title={t("retirer")} className="rounded text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        ))}
        <input
          value={frappe}
          onChange={(e) => {
            setFrappe(e.target.value);
            setActif(0);
            setOuvert(true);
          }}
          onFocus={() => setOuvert(true)}
          onBlur={() => setOuvert(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActif((a) => Math.min(a + 1, propositions.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActif((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter" && propositions[actif]) {
              e.preventDefault();
              ajouter(propositions[actif]);
            } else if (e.key === "Backspace" && !frappe && filtres.length) {
              onChange(filtres.slice(0, -1));
            }
          }}
          role="combobox"
          aria-expanded={ouvert && propositions.length > 0}
          placeholder={filtres.length ? "" : (indication ?? t("direction_filtre"))}
          className="min-w-[8rem] flex-1 bg-transparent py-0.5 text-sm outline-none"
        />
      </div>
      {ouvert && propositions.length > 0 && (
        <ul role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-border bg-background shadow-lg">
          {propositions.map((p, i) => (
            <li
              key={`${p.critere}|${p.valeur}`}
              role="option"
              aria-selected={i === actif}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => ajouter(p)}
              className={cn("flex cursor-pointer items-baseline gap-2 px-3 py-2 text-sm", i === actif ? "bg-muted" : "hover:bg-muted/60")}
            >
              <span className="flex-1">{p.valeur}</span>
              <span className="text-xs text-muted-foreground">{libelle(p.critere)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
