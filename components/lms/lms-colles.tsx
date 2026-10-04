"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDepuisLaListe } from "@/components/taches/depuis-la-liste";
import { useTranslations } from "next-intl";
import { CheckCheck, ChevronLeft, ChevronRight, ClipboardCheck, FileText, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { jourDecale, rangDuJour } from "@/lib/sis/recurrence";
import { lundiDe } from "@/lib/sis/colles-dates";
import { LmsPlanche } from "@/components/lms/lms-planche";
import { LmsEvaluation } from "@/components/lms/lms-evaluation";
import { CollesDeLaSemaine, type ColleDeLEleve } from "@/components/sis/colles-de-la-semaine";
import { LmsRapportsDeColle } from "@/components/lms/lms-rapports-de-colle";
import { LmsFilDeColle } from "@/components/lms/lms-fil-de-colle";

/**
 * **Mes colles** (chantier 0.22, lot 6) — pour le colleur, sa semaine :
 * chaque colle, son groupe et ses élèves ; pour l'élève, la colle de la
 * semaine, recopiée de *Colles* du SIS (0.22.2, lot 1).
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

export function LmsColles({ titre }: { titre: string }) {
  const t = useTranslations("lms");
  const ts = useTranslations("sis");
  // `?du=` : la semaine d'une tâche ; `&creneau=…&fenetre=planche` : sa planche (0.29).
  const depuis = useDepuisLaListe();
  const duDemande = depuis.parametre("du");
  const creneauDemande = depuis.parametre("fenetre") === "planche" ? depuis.parametre("creneau") : null;
  const plancheDemandee = useRef(false);
  const leJour = useCallback((jour: string) => `${ts(JOURS[rangDuJour(jour)])} ${jj_mm(jour)}`, [ts]);
  const titreDe = useCallback((c: ColleDuColleur) => `${c.classe} · ${c.matiere ?? ""} · ${c.groupe ?? ""} · ${leJour(jourDe(c.debut))}`, [leJour]);
  const [lundi, setLundi] = useState<string | null>(duDemande && /^\d{4}-\d{2}-\d{2}$/.test(duDemande) ? duDemande : null);
  const [etat, setEtat] = useState<Reponse | null>(null);
  const [erreur, setErreur] = useState(false);
  const [planche, setPlanche] = useState<{ creneauId: string; semaine: string; titre: string; demandee?: boolean } | null>(null);
  const [evaluation, setEvaluation] = useState<{ creneauId: string; semaine: string; titre: string } | null>(null);
  /** Les rapports de la semaine à rendre complets (0.22.2, lot 4) : le geste de fin de semaine. */
  const [aCompleter, setACompleter] = useState(0);
  const [completion, setCompletion] = useState<"en_cours" | { envoyes: number; echecs: number } | null>(null);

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

  useEffect(() => {
    if (!etat?.colleur || !creneauDemande || plancheDemandee.current) return;
    plancheDemandee.current = true;
    const c = etat.colleur.find((x) => x.creneauId === creneauDemande);
    if (c) setPlanche({ creneauId: creneauDemande, semaine: lundiDe(jourDe(c.debut)), titre: titreDe(c), demandee: true });
  }, [etat, creneauDemande, titreDe]);

  const semaineVue = etat?.colleur ? etat.lundi : null;
  const compterACompleter = useCallback(async (semaine: string) => {
    const r = await apiFetch(`/api/lms/colles/completer?semaine=${semaine}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    const corps = r?.ok ? ((await r.json()) as { colles: Array<{ rapports: number }> }) : null;
    setACompleter(corps ? corps.colles.reduce((n, c) => n + c.rapports, 0) : 0);
  }, []);
  useEffect(() => {
    if (semaineVue && !evaluation) void compterACompleter(semaineVue);
  }, [semaineVue, evaluation, compterACompleter]);

  const completer = async () => {
    if (!semaineVue || !window.confirm(t("completer_confirmer", { n: aCompleter }))) return;
    setCompletion("en_cours");
    const r = await apiFetch("/api/lms/colles/completer", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ semaine: semaineVue }),
    }).catch(() => null);
    const fait = r?.ok ? ((await r.json()) as { envoyes: number; echecs: number }) : { envoyes: 0, echecs: aCompleter };
    if (fait.echecs === 0) setACompleter(0);
    setCompletion(fait);
    void compterACompleter(semaineVue);
  };

  if (erreur) return <p className="px-4 py-6 text-sm text-muted-foreground">{t("indisponible")}</p>;
  if (!etat) return <Loader2 className="w-6 h-6 animate-spin mx-auto my-10 text-muted-foreground" />;

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 space-y-6">
      <h2 className="hidden md:block text-lg font-semibold truncate">{titre}</h2>
      {evaluation && <LmsEvaluation key={`${evaluation.creneauId}|${evaluation.semaine}`} {...evaluation} onFerme={() => setEvaluation(null)} />}
      {planche && (
        <LmsPlanche
          key={`${planche.creneauId}|${planche.semaine}`}
          creneauId={planche.creneauId}
          semaine={planche.semaine}
          titre={planche.titre}
          onFerme={() => {
            setPlanche(null);
            if (planche.demandee) depuis.revenir();
          }}
        />
      )}
      {etat.colleur && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setLundi(jourDecale(etat.lundi, -7))} title={ts("semaine_precedente")} aria-label={ts("semaine_precedente")} className="rounded-md border border-border p-1.5 hover:bg-muted">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="whitespace-nowrap text-sm font-medium tabular-nums">
              {jj_mm(etat.lundi)} → {jj_mm(jourDecale(etat.lundi, 5))}
            </span>
            <button type="button" onClick={() => setLundi(jourDecale(etat.lundi, 7))} title={ts("semaine_suivante")} aria-label={ts("semaine_suivante")} className="rounded-md border border-border p-1.5 hover:bg-muted">
              <ChevronRight className="w-4 h-4" />
            </button>
            {(aCompleter > 0 || (completion && completion !== "en_cours")) && (
              <span className="flex w-full items-center justify-end gap-2 sm:ms-auto sm:w-auto">
                {completion && completion !== "en_cours" && (
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {t("completer_fait", { n: completion.envoyes })}
                    {completion.echecs > 0 && <span className="text-red-500"> · {t("completer_echecs", { n: completion.echecs })}</span>}
                  </span>
                )}
                {aCompleter > 0 && (
                  <button
                    type="button"
                    onClick={() => void completer()}
                    disabled={completion === "en_cours"}
                    title={t("completer_titre")}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted disabled:opacity-50"
                  >
                    {completion === "en_cours" ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCheck className="w-4 h-4" />}
                    {t("completer", { n: aCompleter })}
                  </button>
                )}
              </span>
            )}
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
                              onClick={() => setPlanche({ creneauId: c.creneauId as string, semaine: lundiDe(jourDe(c.debut)), titre: titreDe(c) })}
                              className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-xs hover:bg-muted"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              {t("planche")}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEvaluation({ creneauId: c.creneauId as string, semaine: lundiDe(jourDe(c.debut)), titre: titreDe(c) })}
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
          <h2 className="text-sm font-semibold">{t("colles_cette_semaine")}</h2>
          <CollesDeLaSemaine colles={etat.eleve} vide={t("colles_aucune_semaine")} pied={(c) => (c.debut.slice(0, 10) <= etat.aujourdhui ? <LmsFilDeColle seanceId={c.id} /> : null)} />
        </section>
      )}
      {etat.eleve && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">{t("rapports")}</h2>
          <LmsRapportsDeColle />
        </section>
      )}
    </div>
  );
}
