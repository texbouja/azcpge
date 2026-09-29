"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, ClipboardCheck, Download, Loader2, Mail, Send, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { Superposition } from "@/components/sis/superposition";

/**
 * **L'évaluation d'une colle** (chantier 0.22, lot 7) — un carrousel, une
 * fiche par élève : l'absence, ou une note par rubrique de la grille, et les
 * observations. **L'absence est l'appel de la séance** (Sadik, 30 sept.) :
 * la case l'écrit dans *Absences* du SIS, où elle se justifie et se compte ;
 * un absent n'est pas évalué. On passe d'une fiche à l'autre par les flèches, les noms, ou
 * d'un glissé sur téléphone ; un seul Enregistrer pour toutes les fiches
 * changées. La note est la somme des rubriques : elle se montre, elle ne se
 * saisit pas.
 *
 * **Le rapport** (lot 8) : celui de l'élève affiché, en PDF, et l'envoi de
 * ceux qui ne sont jamais partis ou ont changé depuis — de l'adresse du
 * colleur à celle de chaque élève.
 */
interface Rubrique {
  id: string;
  libelle: string;
  maximum: number;
}

interface Eleve {
  id: string;
  nom: string;
  /** Absent à l'appel de la séance. */
  absent: boolean;
  evaluation: { observations: string | null; notes: Record<string, number>; note: number | null; rapportEnvoyeLe: string | null; rapportAEnvoyer: boolean } | null;
}

interface Reponse {
  ouverte: boolean;
  /** La séance de la colle, dont l'appel porte les absences. */
  seanceId: string;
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

/** Une note tapée, virgule ou point, **par quarts de point** — nulle sinon. */
const lire = (v: string | undefined) => {
  const t = (v ?? "").trim().replace(",", ".");
  return t === "" || !/^\d+(\.(0|00|25|5|50|75))?$/.test(t) ? null : Number(t);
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
  const [envoi, setEnvoi] = useState<{ envoyes: number; echecs: number } | null>(null);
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
            absent: e.absent,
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

  // L'onglet de l'élève affiché se voit en entier, même au bout de la rangée.
  const onglets = useRef<HTMLDivElement>(null);
  useEffect(() => {
    onglets.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [rang, etat]);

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
  /** L'appel change si une case « Absent » a bougé. */
  const appelChange = eleves.some((e) => (fiches[e.id]?.absent ?? e.absent) !== e.absent);
  /** Les évaluations à écrire : celles des présents, changées. */
  const aEvaluer = changees.filter(([, f]) => !f.absent);
  const incompletes = aEvaluer.filter(([, f]) => !entiere(f, grille)).map(([id]) => id);
  const noteDe = (f: Fiche) => (f.absent || !grille.length || !entiere(f, grille) ? null : grille.reduce((s, r) => s + (lire(f.notes[r.id]) ?? 0), 0));

  const enregistrer = async () => {
    setEnCours(true);
    setErreur(null);
    try {
      // **L'appel d'abord** : la feuille de la séance, comme *Absences* l'écrit.
      if (appelChange) {
        const r = await apiFetch(`/api/sis/appel/${etat.seanceId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify({ absents: eleves.filter((e) => fiches[e.id]?.absent).map((e) => e.id) }),
        });
        if (!r.ok) return setErreur("appel_refuse");
      }
      if (aEvaluer.length) {
        const r = await apiFetch("/api/lms/colles/evaluations", {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify({
            creneauId,
            semaine,
            evaluations: aEvaluer.map(([eleveId, f]) => ({
              eleveId,
              observations: f.observations,
              notes: Object.fromEntries(grille.map((rb) => [rb.id, lire(f.notes[rb.id])])),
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
      }
      // Relu : ce qui est à envoyer dépend de ce qui vient d'être enregistré.
      await charger();
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const aEnvoyer = eleves.filter((e) => e.evaluation?.rapportAEnvoyer).length;

  const telechargerLeRapport = async () => {
    if (!eleve) return;
    setErreur(null);
    const r = await apiFetch(`/api/lms/colles/rapports?creneau=${encodeURIComponent(creneauId)}&semaine=${semaine}&eleve=${encodeURIComponent(eleve.id)}`, { headers: getActiveAccountSlotHeaders() });
    if (!r.ok) {
      const corps = (await r.json().catch(() => ({}))) as { error?: string };
      return setErreur(corps.error ?? "indisponible");
    }
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `rapport-${semaine}-${eleve.nom.replace(/\s+/g, "-")}.pdf`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const envoyer = async () => {
    if (!window.confirm(t("rapports_envoyer_confirmer", { n: aEnvoyer }))) return;
    setEnCours(true);
    setErreur(null);
    setEnvoi(null);
    try {
      const r = await apiFetch("/api/lms/colles/rapports", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ creneauId, semaine }),
      });
      if (!r.ok) return setErreur("indisponible");
      const corps = (await r.json()) as { envoyes: string[]; echecs: unknown[] };
      setEnvoi({ envoyes: corps.envoyes.length, echecs: corps.echecs.length });
      await charger();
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

        <div ref={onglets} role="tablist" aria-label={t("planche_eleves")} className="flex gap-1 overflow-x-auto border-b border-border px-4 py-2">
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
                {e.evaluation?.rapportEnvoyeLe && !e.evaluation.rapportAEnvoyer && !f?.change && (
                  <Mail className="w-3 h-3 text-muted-foreground" aria-label={t("rapport_envoye")}>
                    <title>{t("rapport_envoye")}</title>
                  </Mail>
                )}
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

              {!fiche.absent && grille.length === 0 && <p className="text-sm text-muted-foreground">{t("evaluation_sans_grille")}</p>}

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
                <textarea value={fiche.observations} disabled={fiche.absent} onChange={(e) => modifier({ observations: e.target.value })} rows={4} maxLength={4000} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
              </label>
            </fieldset>
          </div>
        ) : (
          <p className="p-6 text-sm text-muted-foreground">{t("colles_aucune_semaine")}</p>
        )}

        <footer className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
          {cleErreur && <p className="me-auto text-sm text-red-500">{t.has(cleErreur) ? t(cleErreur) : t("erreur_indisponible")}</p>}
          {!cleErreur && envoi && (
            <span className="me-auto text-xs tabular-nums text-muted-foreground">
              {t("rapports_envoyes", { n: envoi.envoyes })}
              {envoi.echecs > 0 && <span className="text-red-500"> · {t("rapports_echecs", { n: envoi.echecs })}</span>}
            </span>
          )}
          <button
            type="button"
            onClick={telechargerLeRapport}
            disabled={!eleve?.evaluation || !!fiche?.change || !!fiche?.absent}
            title={t("rapport_titre")}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-40"
          >
            <Download className="w-4 h-4" />
            {t("rapport")}
          </button>
          <button
            type="button"
            onClick={envoyer}
            disabled={enCours || aEnvoyer === 0 || changees.length > 0}
            title={t("rapports_envoyer_titre")}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-40"
          >
            <Send className="w-4 h-4" />
            {t("rapports_envoyer", { n: aEnvoyer })}
          </button>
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
