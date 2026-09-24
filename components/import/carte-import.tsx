"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronDown, Minus, RefreshCw } from "lucide-react";
import type { ChampImport, LigneImportee } from "@/lib/import/lecture";
import { cn } from "@/lib/utils";

/**
 * **Une ligne d'import, sur sa carte** (chantier 0.13, lot 7) : on corrige là
 * où l'on lit l'erreur. Les champs s'éditent dans la carte ; à la sortie d'un
 * champ, la ligne repart au serveur et revient avec sa nature et ses erreurs.
 * Rien ne s'écrit en base sans le bouton Enregistrer de l'écran.
 */
export interface VerdictDeCarte {
  nature?: "nouvelle" | "maj" | "inchangee";
  erreurs: Record<string, string>;
  trouvee?: Record<string, string> | null;
  changements?: Array<{ cle: string; avant: string; apres: string }>;
}

export interface CarteImportProps {
  ligne: LigneImportee;
  verdict?: VerdictDeCarte;
  champs: ChampImport[];
  libelle: string;
  ouverte: boolean;
  /** Absent : la carte ne se replie pas — la saisie des notes. */
  onBasculer?: () => void;
  onChange: (cle: string, valeur: string) => void;
  onQuitter: () => void;
  /** Les champs qui ne s'éditent pas sur cette carte. */
  figes?: string[];
  /** Les champs à valeurs fermées : une liste plutôt qu'une saisie libre. */
  options?: Record<string, string[]>;
  /** Tous les champs sur une ligne : peu de champs, beaucoup de cartes. */
  compacte?: boolean;
  actions?: ReactNode;
}

export function CarteImport({
  ligne,
  verdict,
  champs,
  libelle,
  ouverte,
  onBasculer,
  onChange,
  onQuitter,
  figes = [],
  options = {},
  compacte,
  actions,
}: CarteImportProps) {
  const t = useTranslations("import");
  const fautive = Object.keys(verdict?.erreurs ?? {}).length > 0;
  const nature = verdict?.nature ?? "nouvelle";
  const motif = (m: string) => (t.has(`motif_${m}`) ? t(`motif_${m}`) : m);

  const icone = fautive ? (
    <AlertTriangle className="w-4 h-4 flex-none text-red-500" />
  ) : nature === "maj" ? (
    <RefreshCw className="w-4 h-4 flex-none text-blue-600" aria-label={t("nature_maj")} />
  ) : nature === "inchangee" ? (
    <Minus className="w-4 h-4 flex-none text-muted-foreground" aria-label={t("nature_inchangee")} />
  ) : (
    <CheckCircle2 className="w-4 h-4 flex-none text-green-600" aria-label={t("nature_nouvelle")} />
  );

  return (
    <li
      className={cn(
        "rounded-md border",
        fautive ? "border-red-500/60 bg-red-500/5" : "border-border",
        !fautive && nature === "inchangee" && !ouverte && "opacity-60"
      )}
    >
      <div className="flex items-center gap-2 px-3 py-2">
        {onBasculer ? (
          <button type="button" aria-expanded={ouverte} onClick={onBasculer} className="flex min-w-0 flex-1 items-center gap-2 text-start">
            {icone}
            <span className="truncate text-sm font-medium">{libelle}</span>
            <span className="hidden sm:inline text-xs text-muted-foreground flex-none">{ligne.source}</span>
            <ChevronDown className={cn("ms-auto w-4 h-4 flex-none text-muted-foreground transition-transform", ouverte && "rotate-180")} />
          </button>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {icone}
            <span className="truncate text-sm font-medium">{libelle}</span>
          </div>
        )}
        {actions}
      </div>

      {ouverte && (
        <div className="border-t border-border px-3 py-2 space-y-2">
          {verdict?.trouvee && (
            <div className="text-sm space-y-1">
              <p className="text-muted-foreground">
                {t("trouvee")} : {verdict.trouvee.email}
                {verdict.trouvee.classe && ` · ${verdict.trouvee.classe}`}
                {verdict.trouvee.code && ` · ${verdict.trouvee.code}`}
              </p>
              {(verdict.changements ?? []).map((c) => (
                <p key={c.cle} className="flex flex-wrap items-center gap-1.5">
                  <span className="text-muted-foreground">{champs.find((x) => x.cle === c.cle)?.entete ?? c.cle}</span>
                  <span className="line-through text-muted-foreground">{c.avant || "—"}</span>
                  <ArrowRight className="w-3 h-3" />
                  <span className="font-medium">{c.apres}</span>
                </p>
              ))}
            </div>
          )}

          <div className={cn(compacte ? "flex flex-wrap gap-2" : "grid grid-cols-1 sm:grid-cols-2 gap-2")}>
            {champs.map((c) => {
              const erreur = verdict?.erreurs[c.cle];
              const classe = cn(
                "w-full rounded-md border bg-background px-2 py-1.5 text-sm disabled:opacity-60",
                erreur ? "border-red-500" : "border-border"
              );
              const valeur = ligne.valeurs[c.cle] ?? "";
              const liste = options[c.cle];
              return (
                <label key={c.cle} className={cn("block space-y-0.5", compacte && "min-w-24 flex-1")}>
                  <span className="text-xs text-muted-foreground">{c.entete}</span>
                  {liste ? (
                    <select
                      value={valeur}
                      disabled={figes.includes(c.cle)}
                      onChange={(e) => onChange(c.cle, e.target.value)}
                      onBlur={onQuitter}
                      className={classe}
                    >
                      <option value="">—</option>
                      {!liste.includes(valeur) && valeur && <option value={valeur}>{valeur}</option>}
                      {liste.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      value={valeur}
                      disabled={figes.includes(c.cle)}
                      onChange={(e) => onChange(c.cle, e.target.value)}
                      onBlur={onQuitter}
                      className={classe}
                    />
                  )}
                  {erreur && <span className="block text-xs text-red-600">{motif(erreur)}</span>}
                </label>
              );
            })}
          </div>
        </div>
      )}
    </li>
  );
}
