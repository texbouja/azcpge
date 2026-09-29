"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, ClipboardCheck, Loader2, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { Superposition } from "@/components/sis/superposition";

/**
 * **L'évaluation d'une colle** (chantier 0.22, lot 7) — un carrousel, une
 * fiche par élève : l'absence, ou une note par rubrique de la grille, et les
 * observations. On passe d'une fiche à l'autre par les flèches, les noms, ou
 * d'un glissé sur téléphone ; un seul Enregistrer pour toutes les fiches
 * changées. La note est la somme des rubriques : elle se montre, elle ne se
 * saisit pas.
 */
interface Rubrique {
  id: string;
  libelle: string;
  maximum: number;
}

interface Eleve {
  id: string;
  nom: string;
  evaluation: { absent: boolean; observations: string | null; notes: Record<string, number>; note: number | null } | null;
}

interface Reponse {
  ouverte: boolean;
  bareme: number;
  grille: Rubrique[];
  eleves: Eleve[];
}

/** Ce que le colleur a sous les yeux pour un élève : les notes telles que tapées. */
interface Fiche {
  absent: boolean;
  notes: Record<string, string>;
  observations: string;
  change: boolean;
  enregistree: boolean;
}

const lire = (v: string | undefined) => {
  const t = (v ?? "").trim().replace(",", ".");
  return t === "" || !/^\d+(\.\d{1,2})?$/.test(t) ? null : Number(t);
};

const noteValide = (v: string | undefined, r: Rubrique) => {
  const n = lire(v);
  return n !== null && n <= r.maximum;
};

const entiere = (f: Fiche, grille: Rubrique[]) => f.absent || grille.every((r) => noteValide(f.notes[r.id], r));

export function LmsEvaluation({ creneauId, semaine, titre, onFerme }: { creneauId: string; semaine: string; titre: string; onFerme: () => void }) {
  const t = useTranslations("lms");
  const locale = useLocale();
  const nombre = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);
  const [etat, setEtat] = useState<Reponse | null>(null);
  const [fiches, setFiches] = useState<Record<string, Fiche>>({});
  const [rang, setRang] = useState(0);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const depart = useRef<number | null>(null);

  const charger = useCallback(async () => {
    const r = await apiFetch(`/api/lms/colles/evaluations?creneau=${encodeURIComponent(creneauId)}&semaine=${semaine}`, { headers: getActiveAccountSlotHeaders() });
    if (!r.ok) return setErreur("indisponible");
    const corps = (await r.json()) as Reponse;
    setEtat(corps);
    setFiches(
      Object.fromEntries(
        corps.eleves.map((e) => [
          e.id,
          {
            absent: e.evaluation?.absent ?? false,
            notes: Object.fromEntries(Object.entries(e.evaluation?.notes ?? {}).map(([k, v]) => [k, nombre(v)])),
            observations: e.evaluation?.observations ?? "",
            change: false,
            enregistree: !!e.evaluation,
          },
        ])
      )
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `nombre` ne dépend que de la langue
  }, [creneauId, semaine]);

  useEffect(() => {
    void charger();
  }, [charger]);

  if (!etat) {
    return (
      <Superposition>
        <div className="rounded-lg border border-border bg-background p-8 shadow-lg">
          {erreur ? <p className="text-sm text-muted-foreground">{t("erreur_indisponible")}</p> : <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />}
        </div>
      </Superposition>
    );
  }

  const { grille, eleves } = etat;
  const eleve = eleves[rang];
  const fiche = (eleve && fiches[eleve.id]) || null;
  const modifier = (changement: Partial<Fiche>) => {
    if (!eleve) return;
    setFiches((tous) => ({ ...tous, [eleve.id]: { ...tous[eleve.id], ...changement, change: true } }));
    setErreur(null);
  };
  const aller = (pas: number) => setRang((r) => Math.min(eleves.length - 1, Math.max(0, r + pas)));
  const changees = Object.entries(fiches).filter(([, f]) => f.change);
  const incompletes = changees.filter(([, f]) => !entiere(f, grille)).map(([id]) => id);
  const noteDe = (f: Fiche) => (f.absent || !grille.length || !entiere(f, grille) ? null : grille.reduce((s, r) => s + (lire(f.notes[r.id]) ?? 0), 0));

  const enregistrer = async () => {
    setEnCours(true);
    setErreur(null);
    try {
      const r = await apiFetch("/api/lms/colles/evaluations", {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({
          creneauId,
          semaine,
          evaluations: changees.map(([eleveId, f]) => ({
            eleveId,
            absent: f.absent,
            observations: f.observations,
            notes: f.absent ? {} : Object.fromEntries(grille.map((rb) => [rb.id, lire(f.notes[rb.id])])),
          })),
        }),
      });
      if (!r.ok) {
        const corps = (await r.json().catch(() => ({}))) as { error?: string; eleveId?: string };
        setErreur(corps.error ?? "indisponible");
        const i = eleves.findIndex((e) => e.id === corps.eleveId);
        if (i >= 0) setRang(i);
        return;
      }
      setFiches((tous) => Object.fromEntries(Object.entries(tous).map(([id, f]) => [id, f.change ? { ...f, change: false, enregistree: true } : f])));
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const cleErreur = erreur ? `erreur_${erreur}` : null;
  const note = fiche ? noteDe(fiche) : null;

  return (
    <Superposition>
      <div className="flex max-h-full w-full max-w-xl flex-col overflow-hidden rounded-lg border border-border bg-background shadow-lg">
        <header className="flex items-center gap-2 border-b border-border px-4 py-3">
          <ClipboardCheck className="w-4 h-4 text-muted-foreground" />
          <h2 className="min-w-0 truncate text-base font-semibold">{titre}</h2>
          <button type="button" onClick={onFerme} aria-label={t("fermer")} className="ms-auto rounded p-1 hover:bg-muted">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div role="tablist" aria-label={t("planche_eleves")} className="flex gap-1 overflow-x-auto border-b border-border px-4 py-2">
          {eleves.map((e, i) => {
            const f = fiches[e.id];
            const n = f ? noteDe(f) : null;
            return (
              <button
                key={e.id}
                type="button"
                role="tab"
                aria-selected={rang === i}
                onClick={() => setRang(i)}
                title={incompletes.includes(e.id) ? t("evaluation_incomplete") : undefined}
                className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm", rang === i ? "border-primary bg-primary/10 font-medium" : "border-border hover:bg-muted")}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", incompletes.includes(e.id) ? "bg-amber-500" : f?.enregistree || f?.change ? "bg-primary" : "bg-muted-foreground/30")} />
                {e.nom}
                {f?.absent ? <span className="text-xs text-muted-foreground">{t("evaluation_abs")}</span> : n !== null && <span className="text-xs tabular-nums text-muted-foreground">{nombre(n)}</span>}
                {f?.change && <span aria-hidden>*</span>}
              </button>
            );
          })}
        </div>

        {eleve && fiche ? (
          <div
            className="flex-1 space-y-4 overflow-y-auto p-4 touch-pan-y"
            onPointerDown={(e) => (depart.current = e.pointerType === "touch" ? e.clientX : null)}
            onPointerUp={(e) => {
              if (depart.current === null) return;
              const dx = e.clientX - depart.current;
              depart.current = null;
              if (Math.abs(dx) > 60) aller(dx < 0 ? 1 : -1);
            }}
          >
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => aller(-1)} disabled={rang === 0} aria-label={t("evaluation_precedent")} title={t("evaluation_precedent")} className="rounded-md border border-border p-1.5 hover:bg-muted disabled:opacity-40">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <p className="min-w-0 flex-1 truncate text-center text-lg font-semibold">{eleve.nom}</p>
              <button type="button" onClick={() => aller(1)} disabled={rang === eleves.length - 1} aria-label={t("evaluation_suivant")} title={t("evaluation_suivant")} className="rounded-md border border-border p-1.5 hover:bg-muted disabled:opacity-40">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {!etat.ouverte && <p className="text-center text-sm text-muted-foreground">{t("evaluation_a_venir")}</p>}

            <fieldset disabled={!etat.ouverte} className="space-y-4">
              <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={fiche.absent} onChange={(e) => modifier({ absent: e.target.checked })} className="h-4 w-4" />
                {t("evaluation_absent")}
              </label>

              {!fiche.absent && grille.length > 0 && (
                <div className="divide-y divide-border rounded-md border border-border">
                  {grille.map((r) => {
                    const v = fiche.notes[r.id] ?? "";
                    const faute = v.trim() !== "" && !noteValide(v, r);
                    return (
                      <label key={r.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                        <span className="min-w-0 flex-1">{r.libelle}</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={v}
                          onChange={(e) => modifier({ notes: { ...fiche.notes, [r.id]: e.target.value } })}
                          aria-invalid={faute}
                          className={cn("w-16 rounded-md border bg-background px-2 py-1 text-end tabular-nums", faute ? "border-red-500" : "border-border")}
                        />
                        <span className="w-10 tabular-nums text-muted-foreground">/ {nombre(r.maximum)}</span>
                      </label>
                    );
                  })}
                  <div className="flex items-center gap-3 bg-muted/40 px-3 py-2 text-sm font-semibold">
                    <span className="flex-1">{t("evaluation_note")}</span>
                    <span className="w-16 text-end tabular-nums">{note === null ? "—" : nombre(note)}</span>
                    <span className="w-10 tabular-nums text-muted-foreground">/ {nombre(etat.bareme)}</span>
                  </div>
                </div>
              )}

              <label className="block space-y-1">
                <span className="text-xs text-muted-foreground">{t("evaluation_observations")}</span>
                <textarea value={fiche.observations} onChange={(e) => modifier({ observations: e.target.value })} rows={4} maxLength={4000} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
              </label>
            </fieldset>
          </div>
        ) : (
          <p className="p-6 text-sm text-muted-foreground">{t("colles_aucune_semaine")}</p>
        )}

        <footer className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
          {cleErreur && <p className="me-auto text-sm text-red-500">{t.has(cleErreur) ? t(cleErreur) : t("erreur_indisponible")}</p>}
          <button type="button" onClick={onFerme} className="ms-auto rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("fermer")}
          </button>
          <button
            type="button"
            onClick={enregistrer}
            disabled={enCours || !etat.ouverte || !changees.length || incompletes.length > 0}
            title={incompletes.length ? t("evaluation_incomplete") : undefined}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("enregistrer")}
          </button>
        </footer>
      </div>
    </Superposition>
  );
}
