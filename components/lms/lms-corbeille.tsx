"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, RotateCcw } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";

interface Supprimee {
  id: string;
  titre: string;
  espace: string | null;
  /** Heures murales du centre. */
  supprimeeLe: string;
  expireLe: string;
}

const jour = (mural: string) => `${mural.slice(8, 10)}/${mural.slice(5, 7)}/${mural.slice(2, 4)}`;

/**
 * **La corbeille** (0.42, lot 8) — les publications que le professeur a
 * supprimées, trente jours : *Rétablir* les remet telles qu'elles étaient,
 * public compris.
 */
export function LmsCorbeille({ titre }: { titre: string }) {
  const t = useTranslations("lms");
  const [lignes, setLignes] = useState<Supprimee[] | null>(null);
  const [erreur, setErreur] = useState(false);
  const [enCours, setEnCours] = useState<string | null>(null);

  const charger = useCallback(async () => {
    const r = await apiFetch("/api/lms/corbeille", { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setErreur(true);
    setLignes(((await r.json()) as { publications: Supprimee[] }).publications);
  }, []);
  useEffect(() => void charger(), [charger]);

  const retablir = async (id: string) => {
    setEnCours(id);
    const r = await apiFetch(`/api/lms/corbeille/${id}`, { method: "POST", headers: getActiveAccountSlotHeaders() }).catch(() => null);
    setEnCours(null);
    if (!r?.ok) return setErreur(true);
    setLignes((v) => (v ?? []).filter((l) => l.id !== id));
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-4 space-y-4">
      <h2 className="hidden md:block text-lg font-semibold truncate">{titre}</h2>
      {erreur && <p className="text-sm text-red-500">{t("erreur_indisponible")}</p>}
      {!lignes ? (
        !erreur && <Loader2 className="w-5 h-5 animate-spin text-muted-foreground mx-auto" />
      ) : lignes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("corbeille_vide")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          {lignes.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
              <span dir="auto" className="min-w-0 basis-full truncate text-sm font-medium sm:basis-0 sm:flex-1" title={l.titre}>
                {l.titre}
              </span>
              <span className="me-auto text-xs tabular-nums text-muted-foreground sm:me-0" title={t("corbeille_dates_titre")}>
                {jour(l.supprimeeLe)} → {jour(l.expireLe)}
              </span>
              <button
                type="button"
                onClick={() => void retablir(l.id)}
                disabled={enCours !== null}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted disabled:opacity-60"
              >
                {enCours === l.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                {t("corbeille_retablir")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
