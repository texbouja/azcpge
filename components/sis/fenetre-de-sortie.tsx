"use client";

import { useEffect, useId, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";

/**
 * **La sortie d'un élève** (chantier 0.02.10) — à la direction seule. La
 * fenêtre dit le cas et ce que le geste emporte, en données, avant tout
 * geste ; le bouton porte le nom de ce qu'il fait.
 */
interface Bilan {
  personne: { prenom: string; nom: string; classe: string | null };
  bulletin: boolean;
  donnees: { notes: number; absences: number; colles: number; groupes: number; fils: number };
  aujourdhui: string;
}

const MOTIFS = ["demission", "reorientation", "exclusion", "autre"] as const;

export function FenetreDeSortie({ personneId, onFerme, onSortie }: { personneId: string; onFerme: () => void; onSortie: () => void }) {
  const t = useTranslations("sis");
  const id = useId();
  const ref = useFocusTrap({ isActive: true, onEscape: onFerme, restoreFocus: true });
  const [bilan, setBilan] = useState<Bilan | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [date, setDate] = useState("");
  const [motif, setMotif] = useState("");
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    (async () => {
      const r = await apiFetch(`/api/sis/personnes/${personneId}/sortie`, { headers: getActiveAccountSlotHeaders() });
      const c = (await r.json().catch(() => ({}))) as Bilan & { error?: string };
      if (!r.ok) return setErreur(c.error ?? "indisponible");
      setBilan(c);
      setDate(c.aujourdhui);
    })().catch(() => setErreur("indisponible"));
  }, [personneId]);

  const sortir = async () => {
    setEnCours(true);
    setErreur(null);
    try {
      const r = await apiFetch(`/api/sis/personnes/${personneId}/sortie`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ date, motif }),
      });
      const c = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) return setErreur(c.error ?? "indisponible");
      onSortie();
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const nom = bilan ? `${bilan.personne.prenom} ${bilan.personne.nom}` : "";
  const d = bilan?.donnees;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
      <div ref={ref} role="alertdialog" aria-modal="true" aria-labelledby={`${id}-titre`} className="w-full max-w-md rounded-lg border border-border bg-background shadow-xl">
        <div className="flex items-start gap-4 p-6">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-destructive/10">
            <AlertTriangle className="h-5 w-5 text-destructive" />
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <h2 id={`${id}-titre`} className="text-lg font-semibold">
              {t("sortie_titre", { nom })}
            </h2>
            {!bilan && !erreur && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            {bilan && d && (
              <>
                <p className="text-sm text-muted-foreground">
                  {bilan.bulletin ? t("sortie_avec_bulletin") : t("sortie_sans_bulletin", { classe: bilan.personne.classe ?? "—" })}
                </p>
                {!bilan.bulletin && (
                  <ul className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-sm tabular-nums">
                    <li>{t("sortie_notes", { n: d.notes })}</li>
                    <li>{t("sortie_absences", { n: d.absences })}</li>
                    <li>{t("sortie_colles", { n: d.colles })}</li>
                    <li>{t("sortie_groupes", { n: d.groupes })}</li>
                    <li className="col-span-2">{t("sortie_compte")}</li>
                  </ul>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-0.5">
                    <span className="block text-xs text-muted-foreground">{t("sortie_date")}</span>
                    <input type="date" value={date} max={bilan.aujourdhui} onChange={(e) => setDate(e.target.value)} className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm" />
                  </label>
                  <label className="space-y-0.5">
                    <span className="block text-xs text-muted-foreground">{t("sortie_motif")}</span>
                    <select value={motif} onChange={(e) => setMotif(e.target.value)} className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm">
                      <option value="" />
                      {MOTIFS.map((m) => (
                        <option key={m} value={m}>
                          {t(`sortie_motif_${m}`)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </>
            )}
            {erreur && (
              <p role="alert" className="text-sm text-destructive">
                {t.has(`erreur_${erreur}`) ? t(`erreur_${erreur}`) : t("erreur_indisponible")}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center justify-end gap-3 px-6 pb-6">
          <Button variant="outline" onClick={onFerme}>
            {t("annuler")}
          </Button>
          <Button variant="destructive" onClick={sortir} disabled={!bilan || bilan.bulletin || !motif || !date || enCours}>
            {enCours && <Loader2 className="me-1 h-4 w-4 animate-spin" />}
            {t("sortie_effacer")}
          </Button>
        </div>
      </div>
    </div>
  );
}
