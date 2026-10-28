"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Download, Loader2 } from "lucide-react";
import { Superposition } from "@/components/sis/superposition";
import { cn } from "@/lib/utils";
import { FORMAT_PAR_DEFAUT, PAPIERS, PAR_FEUILLE, type FormatDesPlanches, type Papier } from "@/lib/sis/format-des-planches";

const MEMOIRE = "azcpge.format-des-planches";

/** Le dernier format choisi dans ce navigateur, ou celui par défaut. */
function formatRetenu(): FormatDesPlanches {
  try {
    const lu = JSON.parse(localStorage.getItem(MEMOIRE) ?? "null") as Partial<FormatDesPlanches> | null;
    if (!lu) return FORMAT_PAR_DEFAUT;
    return {
      papier: lu.papier && Object.hasOwn(PAPIERS, lu.papier) ? lu.papier : FORMAT_PAR_DEFAUT.papier,
      paysage: typeof lu.paysage === "boolean" ? lu.paysage : FORMAT_PAR_DEFAUT.paysage,
      par: lu.par && (PAR_FEUILLE as readonly number[]).includes(lu.par) ? lu.par : FORMAT_PAR_DEFAUT.par,
    };
  } catch {
    return FORMAT_PAR_DEFAUT;
  }
}

function Choix<T extends string | number | boolean>({ legende, valeur, options, onChange }: { legende: string; valeur: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  return (
    <fieldset className="space-y-1">
      <legend className="text-xs text-muted-foreground">{legende}</legend>
      <div className="inline-flex rounded-md border border-border p-0.5">
        {options.map(([v, libelle]) => (
          <button
            key={String(v)}
            type="button"
            aria-pressed={v === valeur}
            onClick={() => onChange(v)}
            className={cn("min-w-14 rounded px-3 py-1.5 text-sm", v === valeur ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
          >
            {libelle}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * **Le format des planches** (0.22.10) — ce que le bouton PDF ouvre : le
 * papier, l'orientation, les planches par feuille. Le choix se retient dans
 * le navigateur.
 */
export function FenetreFormatDesPlanches({ onTelecharger, onFerme }: { onTelecharger: (f: FormatDesPlanches) => Promise<void>; onFerme: () => void }) {
  const t = useTranslations("lms");
  const [format, setFormat] = useState(formatRetenu);
  const [enCours, setEnCours] = useState(false);
  const changer = (f: Partial<FormatDesPlanches>) => setFormat((x) => ({ ...x, ...f }));

  const telecharger = async () => {
    try {
      localStorage.setItem(MEMOIRE, JSON.stringify(format));
    } catch {
      /* préférence de confort */
    }
    setEnCours(true);
    try {
      await onTelecharger(format);
    } finally {
      setEnCours(false);
    }
  };

  return (
    <Superposition>
      <div className="w-full max-w-sm rounded-lg border border-border bg-background shadow-lg">
        <header className="border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">{t("planches_format")}</h2>
        </header>
        <div className="space-y-4 px-4 py-4">
          <Choix legende={t("planches_papier")} valeur={format.papier} options={(Object.keys(PAPIERS) as Papier[]).map((p) => [p, p])} onChange={(papier) => changer({ papier })} />
          <Choix
            legende={t("planches_orientation")}
            valeur={format.paysage}
            options={[
              [false, t("planches_portrait")],
              [true, t("planches_paysage")],
            ]}
            onChange={(paysage) => changer({ paysage })}
          />
          <Choix legende={t("planches_par_feuille")} valeur={format.par} options={PAR_FEUILLE.map((n) => [n, String(n)])} onChange={(par) => changer({ par })} />
        </div>
        <footer className="flex justify-end gap-2 border-t border-border px-4 py-3">
          <button type="button" onClick={onFerme} className="rounded-md border border-border px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          <button type="button" onClick={telecharger} disabled={enCours} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-60">
            {enCours ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {t("telecharger")}
          </button>
        </footer>
      </div>
    </Superposition>
  );
}
