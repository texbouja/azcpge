"use client";

import { useMemo, useState, type ComponentType } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Search, X } from "lucide-react";
import { Superposition } from "@/components/sis/superposition";

/**
 * **La fenêtre de choix** (chantier 0.36.2, lot 1) — celle de *Depuis
 * Fichiers* (0.13.3), partagée avec *Depuis Contenu* : un en-tête, une
 * recherche sans accents ni casse, la liste. Ce que la liste porte, et ce
 * que le choix déclenche, sont à l'appelant.
 */
export interface Choix {
  id: string;
  nom: string;
  /** Ce qui s'écrit sous le nom : dossier, date, taille. */
  detail: string;
  /** Ce sur quoi la recherche porte, en plus du nom. */
  cherche?: string;
  Icone: ComponentType<{ className?: string }>;
  /** Non choisissable, et pourquoi (le `title`). */
  refus?: string;
  title?: string;
}

/** Sans accents ni casse : « rentree » trouve « Rentrée ». */
export const plat = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function FenetreDeChoix({
  titre,
  Icone,
  formats,
  choix,
  charge,
  erreur,
  onChoisir,
  onFerme,
}: {
  titre: string;
  Icone: ComponentType<{ className?: string }>;
  formats: string[];
  /** Nul : en cours de lecture. */
  choix: Choix[] | null;
  /** Le choix en cours de chargement. */
  charge: string | null;
  erreur: string | null;
  onChoisir: (id: string) => void;
  onFerme: () => void;
}) {
  const t = useTranslations("depuis_fichiers");
  const [cherche, setCherche] = useState("");
  const vus = useMemo(() => {
    const q = plat(cherche.trim());
    return (choix ?? []).filter((c) => !q || plat(`${c.nom} ${c.cherche ?? ""}`).includes(q));
  }, [choix, cherche]);

  return (
    <Superposition>
      <div role="dialog" aria-label={titre} className="flex w-full max-w-lg max-h-full flex-col overflow-hidden rounded-lg border border-border bg-background shadow-lg">
        <header className="flex items-center gap-2 border-b border-border px-4 py-3">
          <Icone className="w-4 h-4 text-muted-foreground" />
          <h2 className="text-base font-semibold">{titre}</h2>
          <span className="ms-auto text-xs uppercase text-muted-foreground">{formats.join(" · ")}</span>
          <button type="button" onClick={onFerme} aria-label={t("fermer")} className="rounded p-1 hover:bg-muted">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="border-b border-border px-4 py-2">
          <label className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5">
            <Search className="w-4 h-4 text-muted-foreground" />
            <input
              value={cherche}
              onChange={(e) => setCherche(e.target.value)}
              placeholder={t("chercher")}
              aria-label={t("chercher")}
              autoFocus
              className="w-full bg-transparent text-sm outline-none"
            />
          </label>
        </div>

        <div className="min-h-[8rem] flex-1 overflow-y-auto">
          {!choix ? (
            !erreur && <Loader2 className="mx-auto my-8 w-5 h-5 animate-spin text-muted-foreground" />
          ) : vus.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="divide-y divide-border">
              {vus.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onChoisir(c.id)}
                    disabled={!!c.refus || charge !== null}
                    title={c.refus ?? c.title}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-start hover:bg-muted disabled:opacity-50"
                  >
                    {charge === c.id ? <Loader2 className="w-5 h-5 shrink-0 animate-spin text-muted-foreground" /> : <c.Icone className="w-5 h-5 shrink-0 text-muted-foreground" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{c.nom}</span>
                      <span className="block truncate text-xs text-muted-foreground">{c.detail}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {erreur && <p className="border-t border-border px-4 py-2 text-sm text-red-500">{erreur}</p>}
      </div>
    </Superposition>
  );
}
