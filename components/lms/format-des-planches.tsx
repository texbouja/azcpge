"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Download, Eye, Loader2 } from "lucide-react";
import { Superposition } from "@/components/sis/superposition";
import { cn } from "@/lib/utils";
import { caseDuFormat, DISPOSITIONS, FORMAT_PAR_DEFAUT, PAPIERS, type FormatDesPlanches, type Papier } from "@/lib/sis/format-des-planches";

const MEMOIRE = "azcpge.format-des-planches";

/** Le dernier format choisi dans ce navigateur, ou celui par défaut. */
function formatRetenu(): FormatDesPlanches {
  try {
    const lu = JSON.parse(localStorage.getItem(MEMOIRE) ?? "null") as Partial<FormatDesPlanches> | null;
    if (!lu) return FORMAT_PAR_DEFAUT;
    const disposition = DISPOSITIONS.find((d) => d.paysage === lu.paysage && d.par === lu.par) ?? FORMAT_PAR_DEFAUT;
    return { papier: lu.papier && Object.hasOwn(PAPIERS, lu.papier) ? lu.papier : FORMAT_PAR_DEFAUT.papier, paysage: disposition.paysage, par: disposition.par };
  } catch {
    return FORMAT_PAR_DEFAUT;
  }
}

/** Le pictogramme d'une disposition : la feuille, ses cases, quelques lignes de texte dans chacune. */
function Pictogramme({ paysage, par }: Pick<FormatDesPlanches, "paysage" | "par">) {
  const { colonnes, lignes } = caseDuFormat({ papier: "A4", paysage, par });
  const [l, h] = paysage ? [42, 30] : [30, 42];
  const [cl, ch] = [l / colonnes, h / lignes];
  const cases = Array.from({ length: colonnes * lignes }, (_, k) => [(k % colonnes) * cl, Math.floor(k / colonnes) * ch]);
  return (
    <svg viewBox="-1 -1 44 44" className="h-12 w-12" aria-hidden>
      <g transform={`translate(${(42 - l) / 2} ${(42 - h) / 2})`}>
        <rect width={l} height={h} rx="1" className="fill-background stroke-current" strokeWidth="1" />
        {cases.map(([x, y], k) => (
          <g key={k} className="stroke-current" strokeWidth="0.8" strokeLinecap="round">
            {[0.22, 0.4, 0.55, 0.7].map((f, i) => (
              <line key={i} x1={x + cl * 0.18} x2={x + cl * (i === 0 ? 0.6 : 0.82)} y1={y + ch * f} y2={y + ch * f} opacity={i === 0 ? 0.9 : 0.45} />
            ))}
          </g>
        ))}
        {Array.from({ length: colonnes - 1 }, (_, i) => <line key={`c${i}`} x1={cl * (i + 1)} x2={cl * (i + 1)} y1="0" y2={h} className="stroke-current" strokeWidth="0.6" strokeDasharray="1.5 1.5" />)}
        {Array.from({ length: lignes - 1 }, (_, i) => <line key={`l${i}`} y1={ch * (i + 1)} y2={ch * (i + 1)} x1="0" x2={l} className="stroke-current" strokeWidth="0.6" strokeDasharray="1.5 1.5" />)}
      </g>
    </svg>
  );
}

/**
 * **Le format des planches** (0.22.10) — ce que le bouton PDF ouvre : le
 * papier, puis la disposition, en pictogrammes. Le choix se retient dans le
 * navigateur.
 */
export function FenetreFormatDesPlanches({ onTelecharger, onVoir, onFerme }: { onTelecharger: (f: FormatDesPlanches) => Promise<void>; /** Lire dans la liseuse (0.37.3). */ onVoir?: (f: FormatDesPlanches) => void; onFerme: () => void }) {
  const t = useTranslations("lms");
  const [format, setFormat] = useState(formatRetenu);
  const [enCours, setEnCours] = useState(false);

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
          <fieldset className="space-y-1">
            <legend className="text-xs text-muted-foreground">{t("planches_papier")}</legend>
            <div className="inline-flex rounded-md border border-border p-0.5">
              {(Object.keys(PAPIERS) as Papier[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={p === format.papier}
                  onClick={() => setFormat((x) => ({ ...x, papier: p }))}
                  className={cn("min-w-14 rounded px-3 py-1.5 text-sm", p === format.papier ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
                >
                  {p}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="space-y-1">
            <legend className="text-xs text-muted-foreground">{t("planches_disposition")}</legend>
            <div className="flex flex-wrap gap-2">
              {DISPOSITIONS.map((d) => {
                const choisie = d.paysage === format.paysage && d.par === format.par;
                const nom = t("planches_disposition_nom", { orientation: t(d.paysage ? "planches_paysage" : "planches_portrait"), par: d.par });
                return (
                  <button
                    key={`${d.paysage}-${d.par}`}
                    type="button"
                    aria-pressed={choisie}
                    aria-label={nom}
                    title={nom}
                    onClick={() => setFormat((x) => ({ ...x, ...d }))}
                    className={cn("rounded-md border p-1", choisie ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted")}
                  >
                    <Pictogramme {...d} />
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>
        <footer className="flex justify-end gap-2 border-t border-border px-4 py-3">
          <button type="button" onClick={onFerme} className="rounded-md border border-border px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          {onVoir && (
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.setItem(MEMOIRE, JSON.stringify(format));
                } catch {
                  /* préférence de confort */
                }
                onVoir(format);
              }}
              disabled={enCours}
              title={t("mur_piece_lire")}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-60"
            >
              <Eye className="w-4 h-4" />
              {t("mur_piece_lire")}
            </button>
          )}
          <button type="button" onClick={telecharger} disabled={enCours} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-60">
            {enCours ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {t("telecharger")}
          </button>
        </footer>
      </div>
    </Superposition>
  );
}
