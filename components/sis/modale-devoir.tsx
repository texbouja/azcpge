"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";

/**
 * **Publier un événement d'agenda dans l'écran Devoirs.**
 *
 * L'acte porte ce dont il a besoin — la matière, le poids —, et rien de plus :
 * le barème se décide avec le sujet et se saisira avec les notes.
 *
 * **Le refus se lit ici.** Sans matière, sans classe, hors de l'année
 * scolaire, hors nature : la fenêtre le dit et reste ouverte. L'éditeur
 * corrige dans l'agenda, puis republie.
 */
export interface DevoirAPublier {
  periodeId: string;
  libelle: string;
  /** Ce qui est déjà posé, quand on republie. */
  matiereId: string | null;
  coefficient: string | null;
  publie: boolean;
}

export function ModaleDevoir({
  cible,
  onFerme,
  onPublie,
}: {
  cible: DevoirAPublier;
  onFerme: () => void;
  onPublie: () => void;
}) {
  const t = useTranslations("sis");
  const [matieres, setMatieres] = useState<Array<{ id: string; nom: string }>>([]);
  const [matiereId, setMatiereId] = useState(cible.matiereId ?? "");
  const [coefficient, setCoefficient] = useState(cible.coefficient ?? "1");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [champsFautifs, setChampsFautifs] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      const r = await apiFetch("/api/sis/matieres", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return;
      const m = (await r.json()) as { matieres: Array<{ id: string; nom: string }> };
      setMatieres(m.matieres ?? []);
    })();
  }, []);

  const agir = async (publier: boolean) => {
    setEnCours(true);
    setErreur(null);
    setChampsFautifs([]);

    try {
      const r = await apiFetch(`/api/sis/periodes/${cible.periodeId}/devoir`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify(publier ? { matiereId, coefficient } : { publier: false }),
      });

      if (r.ok) {
        onPublie();
        return;
      }

      const c = (await r.json().catch(() => ({}))) as { error?: string; champs?: string[] };
      setErreur(c.error ?? "indisponible");
      setChampsFautifs(c.champs ?? []);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const champ = (nom: string) =>
    cn(
      "w-full rounded-md border bg-background px-3 py-2 text-sm",
      champsFautifs.includes(nom) ? "border-red-500" : "border-border"
    );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-lg border border-border bg-background shadow-lg">
        <header className="border-b border-border px-4 py-3">
          <button
            onClick={onFerme}
            title={t("fermer")}
            aria-label={t("fermer")}
            className="float-end rounded-md p-1 text-muted-foreground hover:bg-muted"
          >
            <X className="w-4 h-4" />
          </button>
          <h2 className="text-base font-semibold">{t("devoir_publier")}</h2>
          <p className="text-sm text-muted-foreground">{cible.libelle}</p>
        </header>

        <div className="space-y-3 px-4 py-3">
          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_matiere")}</span>
            <select value={matiereId} onChange={(e) => setMatiereId(e.target.value)} className={champ("matiereId")}>
              <option value="">{t("champ_matiere_aucune")}</option>
              {matieres.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nom}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1" title={t("champ_coefficient_aide")}>
            <span className="text-xs text-muted-foreground">{t("champ_coefficient")}</span>
            <input
              inputMode="decimal"
              value={coefficient}
              onChange={(e) => setCoefficient(e.target.value)}
              className={champ("coefficient")}
            />
          </label>

          {erreur && (
            <p
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm"
            >
              {t(`erreur_${erreur}`)}
            </p>
          )}
        </div>

        <footer className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
          {cible.publie && (
            <button
              onClick={() => agir(false)}
              disabled={enCours}
              className="me-auto rounded-md border border-border px-3 py-2 text-sm text-destructive hover:bg-muted disabled:opacity-60"
            >
              {t("devoir_depublier")}
            </button>
          )}

          <button onClick={onFerme} className="ms-auto rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>

          <button
            onClick={() => agir(true)}
            disabled={enCours}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {cible.publie ? t("devoir_republier") : t("devoir_publier")}
          </button>
        </footer>
      </div>
    </div>
  );
}
