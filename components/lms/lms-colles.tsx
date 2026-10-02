"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, ClipboardCheck, FileText, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { jourDecale, rangDuJour } from "@/lib/sis/recurrence";
import { lundiDe } from "@/lib/sis/colles-dates";
import { LmsPlanche } from "@/components/lms/lms-planche";
import { LmsEvaluation } from "@/components/lms/lms-evaluation";
import { ProgrammeLu, type ProgrammeDeColle } from "@/components/lms/lms-programme-de-colle";

/**
 * **Mes colles** (chantier 0.22, lot 6) — pour le colleur, sa semaine :
 * chaque colle, son groupe et ses élèves ; pour l'élève, ses colles à venir.
 * Les heures sont murales : elles se lisent telles qu'écrites, sans `Date`.
 */
interface ColleDuColleur {
  id: string;
  creneauId: string | null;
  nature: string;
  debut: string;
  fin: string;
  classe: string;
  matiere: string | null;
  salle: string | null;
  groupe: string | null;
  eleves: string[];
}

interface ColleDeLEleve {
  id: string;
  nature: string;
  debut: string;
  fin: string;
  matiere: string | null;
  salle: string | null;
  colleur: string | null;
  groupe: string | null;
  programme: ProgrammeDeColle | null;
}

interface Reponse {
  aujourdhui: string;
  lundi: string;
  colleur: ColleDuColleur[] | null;
  eleve: ColleDeLEleve[] | null;
}

const JOURS = ["jour_lundi", "jour_mardi", "jour_mercredi", "jour_jeudi", "jour_vendredi", "jour_samedi", "jour_dimanche"];
const jourDe = (mural: string) => mural.slice(0, 10);
const heure = (mural: string) => mural.slice(11, 16);
const jj_mm = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

export function LmsColles() {
  const t = useTranslations("lms");
  const ts = useTranslations("sis");
  const [lundi, setLundi] = useState<string | null>(null);
  const [etat, setEtat] = useState<Reponse | null>(null);
  const [erreur, setErreur] = useState(false);
  const [planche, setPlanche] = useState<{ creneauId: string; semaine: string; titre: string } | null>(null);
  const [evaluation, setEvaluation] = useState<{ creneauId: string; semaine: string; titre: string } | null>(null);

  const charger = useCallback(async (du: string | null) => {
    setErreur(false);
    try {
      const r = await apiFetch(`/api/lms/colles${du ? `?du=${du}` : ""}`, { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return setErreur(true);
      setEtat((await r.json()) as Reponse);
    } catch {
      setErreur(true);
    }
  }, []);

  useEffect(() => {
    void charger(lundi);
  }, [charger, lundi]);

  if (erreur) return <p className="px-4 py-6 text-sm text-muted-foreground">{t("indisponible")}</p>;
  if (!etat) return <Loader2 className="w-6 h-6 animate-spin mx-auto my-10 text-muted-foreground" />;

  const leJour = (jour: string) => `${ts(JOURS[rangDuJour(jour)])} ${jj_mm(jour)}`;

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 space-y-6">
      {evaluation && <LmsEvaluation key={`${evaluation.creneauId}|${evaluation.semaine}`} {...evaluation} onFerme={() => setEvaluation(null)} />}
      {planche && <LmsPlanche key={`${planche.creneauId}|${planche.semaine}`} {...planche} onFerme={() => setPlanche(null)} />}
      {etat.colleur && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setLundi(jourDecale(etat.lundi, -7))} title={ts("semaine_precedente")} aria-label={ts("semaine_precedente")} className="rounded-md border border-border p-1.5 hover:bg-muted">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-medium tabular-nums">
              {jj_mm(etat.lundi)} → {jj_mm(jourDecale(etat.lundi, 5))}
            </span>
            <button type="button" onClick={() => setLundi(jourDecale(etat.lundi, 7))} title={ts("semaine_suivante")} aria-label={ts("semaine_suivante")} className="rounded-md border border-border p-1.5 hover:bg-muted">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {etat.colleur.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("colles_aucune_semaine")}</p>
          ) : (
            [...new Set(etat.colleur.map((c) => jourDe(c.debut)))].map((jour) => (
              <div key={jour} className="space-y-1">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{leJour(jour)}</h3>
                <ul className="divide-y divide-border rounded-md border border-border">
                  {etat.colleur!.filter((c) => jourDe(c.debut) === jour).map((c) => (
                    <li key={c.id} className="px-3 py-2 text-sm">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                        <span className="tabular-nums font-medium">{heure(c.debut)}–{heure(c.fin)}</span>
                        <span className="font-medium">{c.classe}</span>
                        {c.matiere && <span>{c.matiere}</span>}
                        {c.groupe && <span className="text-muted-foreground">{c.groupe}</span>}
                        {c.salle && <span className="text-muted-foreground">{c.salle}</span>}
                        {c.nature === "simulation" && <span className="text-xs text-muted-foreground">{t("colles_simulation")}</span>}
                        {c.creneauId && (
                          <span className="ms-auto inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPlanche({ creneauId: c.creneauId as string, semaine: lundiDe(jourDe(c.debut)), titre: `${c.classe} · ${c.matiere ?? ""} · ${c.groupe ?? ""} · ${leJour(jourDe(c.debut))}` })}
                              className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-xs hover:bg-muted"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              {t("planche")}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEvaluation({ creneauId: c.creneauId as string, semaine: lundiDe(jourDe(c.debut)), titre: `${c.classe} · ${c.matiere ?? ""} · ${c.groupe ?? ""} · ${leJour(jourDe(c.debut))}` })}
                              className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-xs hover:bg-muted"
                            >
                              <ClipboardCheck className="w-3.5 h-3.5" />
                              {t("evaluer")}
                            </button>
                          </span>
                        )}
                      </div>
                      {c.eleves.length > 0 && <p className="mt-0.5 text-xs text-muted-foreground">{c.eleves.join(", ")}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>
      )}

      {etat.eleve && (
        <section className="space-y-2">
          {etat.eleve.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("colles_aucune_a_venir")}</p>
          ) : (
            <ul className="divide-y divide-border rounded-md border border-border">
              {etat.eleve.map((c) => (
                <li key={c.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3 py-2 text-sm">
                  <span className="w-28 shrink-0 font-medium">{leJour(jourDe(c.debut))}</span>
                  <span className="tabular-nums">{heure(c.debut)}–{heure(c.fin)}</span>
                  {c.matiere && <span className="font-medium">{c.matiere}</span>}
                  {c.colleur && <span className="text-muted-foreground">{c.colleur}</span>}
                  {c.salle && <span className="text-muted-foreground">{c.salle}</span>}
                  {c.programme && <ProgrammeLu programme={c.programme} className="basis-full pt-1 text-muted-foreground" />}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
