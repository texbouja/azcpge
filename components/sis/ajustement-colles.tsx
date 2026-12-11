"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { SettingsSection } from "@/components/settings/settings-section";

/**
 * **L'ajustement des colles** (chantiers 0.22.20, 0.22.21) — l'écran
 * Réglages › SIS › Colles : la direction l'écrit, les enseignants le lisent.
 *
 * L'option d'abord : l'ajustement en marche ou non. En marche, les matières
 * de colle, cochées quand elles gardent leurs notes brutes ; puis, pour la
 * direction, le biais mesuré de chaque colleur, par trimestre, niveau et
 * matière. Une matière gardée brute montre ses biais barrés ; un colleur sans
 * élève commun avec un collègue, un tiret.
 */
interface Colleur {
  colleur: string;
  biais: number;
  mesure: number;
  notes: number;
  mesurable: boolean;
}

interface Etat {
  actif: boolean;
  peutEcrire: boolean;
  matieres: Array<{ id: string; nom: string }>;
  sansAjustement: string[];
  groupes: Array<{ matiereId: string; niveau: string; trimestre: number; exclue: boolean; colleurs: Colleur[] }>;
}

const signe = (n: number) => (n > 0 ? `+${n.toFixed(2)}` : n.toFixed(2));

export function AjustementColles() {
  const tr = useTranslations("settings.sis");
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [ferme, setFerme] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch("/api/sis/colles-ajustement", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) {
        if (r.status === 403 || r.status === 404) setFerme(true);
        else setErreur(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "indisponible");
        return;
      }
      setEtat((await r.json()) as Etat);
    } catch {
      setErreur("indisponible");
    }
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  const envoyer = async (corps: { actif?: boolean; sansAjustement?: string[] }) => {
    setEnCours(true);
    try {
      const r = await apiFetch("/api/sis/colles-ajustement", {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify(corps),
      });
      if (!r.ok) setErreur(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "indisponible");
      else {
        setErreur(null);
        setEtat((await r.json()) as Etat);
      }
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const basculer = (matiereId: string) => {
    if (!etat) return;
    void envoyer({ sansAjustement: etat.sansAjustement.includes(matiereId) ? etat.sansAjustement.filter((m) => m !== matiereId) : [...etat.sansAjustement, matiereId] });
  };

  if (ferme) return null;
  if (!etat) {
    return (
      <SettingsSection title={tr("ajustement_title")}>
        {erreur ? <p role="alert" className="text-sm text-red-500">{t(`erreur_${erreur}`)}</p> : <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
      </SettingsSection>
    );
  }

  const nomDe = new Map(etat.matieres.map((m) => [m.id, m.nom]));
  const trimestres = [...new Set(etat.groupes.map((g) => g.trimestre))];

  return (
    <SettingsSection title={tr("ajustement_title")}>
      <div className="space-y-4">
        <label className="inline-flex items-center gap-2 text-sm font-medium" title={tr("ajustement_actif_aide")}>
          <input type="checkbox" checked={etat.actif} disabled={!etat.peutEcrire || enCours} onChange={() => void envoyer({ actif: !etat.actif })} className="h-4 w-4" />
          {tr("ajustement_actif")}
          {enCours && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </label>

        {etat.actif && (
          <div className="space-y-1.5">
            <p className="text-sm font-medium" title={tr("ajustement_bruts_aide")}>{tr("ajustement_bruts")}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {etat.matieres.map((m) => (
                <label key={m.id} className="inline-flex items-center gap-1.5 text-sm">
                  <input type="checkbox" checked={etat.sansAjustement.includes(m.id)} disabled={!etat.peutEcrire || enCours} onChange={() => basculer(m.id)} className="h-4 w-4" />
                  {m.nom}
                </label>
              ))}
            </div>
          </div>
        )}

        {trimestres.map((rang) => (
          <div key={rang} className="space-y-2">
            <p className="text-sm font-medium">{t("devoirs_trimestre", { rang })}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {etat.groupes
                .filter((g) => g.trimestre === rang)
                .map((g) => (
                  <div key={`${g.matiereId}|${g.niveau}`} className="rounded-md border border-border">
                    <div className="flex items-center justify-between border-b border-border bg-muted/50 px-3 py-1.5 text-xs font-semibold">
                      <span>{nomDe.get(g.matiereId) ?? g.matiereId}</span>
                      <span className="text-muted-foreground">{g.niveau}</span>
                    </div>
                    <table className="w-full text-sm">
                      <tbody>
                        {g.colleurs.map((c) => (
                          <tr key={c.colleur} className="border-t border-border first:border-t-0">
                            <td className="px-3 py-1">{c.colleur}</td>
                            <td className="w-16 px-2 py-1 text-end text-xs tabular-nums text-muted-foreground" title={tr("ajustement_notes_aide")}>
                              {c.notes}
                            </td>
                            <td
                              className={cn("w-20 px-3 py-1 text-end tabular-nums", (g.exclue || !c.mesurable) && "text-muted-foreground", g.exclue && c.mesurable && "line-through")}
                              title={!c.mesurable ? tr("ajustement_non_mesurable") : g.exclue ? tr("ajustement_exclue") : tr("ajustement_biais_aide", { mesure: signe(c.mesure) })}
                            >
                              {c.mesurable ? signe(g.exclue ? c.mesure : c.biais) : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
            </div>
          </div>
        ))}
        {erreur && <p role="alert" className="text-sm text-red-500">{t(`erreur_${erreur}`)}</p>}
      </div>
    </SettingsSection>
  );
}
