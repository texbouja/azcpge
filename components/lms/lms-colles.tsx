"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDepuisLaListe } from "@/components/taches/depuis-la-liste";
import { useTranslations } from "next-intl";
import { ArrowLeft, Check, CheckCheck, ChevronLeft, ChevronRight, ClipboardCheck, FileText, Loader2, type LucideIcon } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { jourDecale, rangDuJour } from "@/lib/sis/recurrence";
import { lundiDe } from "@/lib/sis/colles-dates";
import { cn } from "@/lib/utils";
import { LmsPlanche } from "@/components/lms/lms-planche";
import { LmsEvaluation } from "@/components/lms/lms-evaluation";
import { CollesDeLaSemaine, type ColleDeLEleve } from "@/components/sis/colles-de-la-semaine";
import { LmsRapportsDeColle } from "@/components/lms/lms-rapports-de-colle";
import { LmsFilDeColle } from "@/components/lms/lms-fil-de-colle";
import { FenetreDeLEleve } from "@/components/sis/fenetre-de-l-eleve";
import { useEtatFacultatifDeLEcran } from "@/hooks/use-etat-de-l-ecran";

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
  eleves: Array<{ id: string; nom: string }>;
  planches: number;
  evaluees: number;
  close: boolean;
}

/** L'écran de travail d'une colle (0.22.5) : sa planche ou son évaluation, à la place de la liste. */
type Vue = "planche" | "evaluation";
interface Travail {
  creneauId: string;
  semaine: string;
  titre: string;
  vue: Vue;
  /** Ouvert depuis *Mes tâches* : on y revient (0.29). */
  demandee?: boolean;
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

/** `nature` : *Mes colles*, ou *Mes simulations* du colleur (0.33) — le même écran, ses seules séances. */
export function LmsColles({ titre, nature = "colle" }: { titre: string; nature?: "colle" | "simulation" }) {
  const t = useTranslations("lms");
  const ts = useTranslations("sis");
  // `?du=` : la semaine d'une tâche ; `&creneau=…&fenetre=planche` : sa planche (0.29).
  const depuis = useDepuisLaListe();
  const duDemande = depuis.parametre("du");
  const creneauDemande = depuis.parametre("fenetre") === "planche" ? depuis.parametre("creneau") : null;
  const plancheDemandee = useRef(false);
  const leJour = useCallback((jour: string) => `${ts(JOURS[rangDuJour(jour)])} ${jj_mm(jour)}`, [ts]);
  const titreDe = useCallback((c: ColleDuColleur) => `${c.classe} · ${c.matiere ?? ""} · ${c.groupe ?? ""} · ${leJour(jourDe(c.debut))}`, [leJour]);
  // La semaine vit dans l'adresse (`?du=`) : précédent et suivant la rouvrent (0.11.1).
  const [, setLundi] = useEtatFacultatifDeLEcran("du");
  const lundi = duDemande && /^\d{4}-\d{2}-\d{2}$/.test(duDemande) ? duDemande : null;
  const [etat, setEtat] = useState<Reponse | null>(null);
  const [erreur, setErreur] = useState(false);
  const [travail, setTravail] = useState<Travail | null>(null);
  /** La carte d'un élève, ouverte sur son nom (0.04.10). */
  const [carte, setCarte] = useState<string | null>(null);
  /** Les rapports de la semaine à rendre complets (0.22.2, lot 4) : le geste de fin de semaine. */
  const [aCompleter, setACompleter] = useState(0);
  const [completion, setCompletion] = useState<"en_cours" | { envoyes: number; echecs: number } | null>(null);

  const charger = useCallback(async (du: string | null) => {
    setErreur(false);
    try {
      const q = new URLSearchParams({ nature });
      if (du) q.set("du", du);
      const r = await apiFetch(`/api/lms/colles?${q}`, { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return setErreur(true);
      setEtat((await r.json()) as Reponse);
    } catch {
      setErreur(true);
    }
  }, [nature]);

  useEffect(() => {
    void charger(lundi);
  }, [charger, lundi]);

  useEffect(() => {
    if (!etat?.colleur || !creneauDemande || plancheDemandee.current) return;
    plancheDemandee.current = true;
    const c = etat.colleur.find((x) => x.creneauId === creneauDemande);
    if (c) setTravail({ creneauId: creneauDemande, semaine: lundiDe(jourDe(c.debut)), titre: titreDe(c), vue: "planche", demandee: true });
  }, [etat, creneauDemande, titreDe]);

  const semaineVue = etat?.colleur ? etat.lundi : null;
  const compterACompleter = useCallback(async (semaine: string) => {
    const r = await apiFetch(`/api/lms/colles/completer?semaine=${semaine}&nature=${nature}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    const corps = r?.ok ? ((await r.json()) as { colles: Array<{ rapports: number }> }) : null;
    setACompleter(corps ? corps.colles.reduce((n, c) => n + c.rapports, 0) : 0);
  }, [nature]);
  useEffect(() => {
    if (semaineVue && !travail) void compterACompleter(semaineVue);
  }, [semaineVue, travail, compterACompleter]);

  const completer = async () => {
    if (!semaineVue || !window.confirm(t("completer_confirmer", { n: aCompleter }))) return;
    setCompletion("en_cours");
    const r = await apiFetch("/api/lms/colles/completer", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ semaine: semaineVue, nature }),
    }).catch(() => null);
    const fait = r?.ok ? ((await r.json()) as { envoyes: number; echecs: number }) : { envoyes: 0, echecs: aCompleter };
    if (fait.echecs === 0) setACompleter(0);
    setCompletion(fait);
    void compterACompleter(semaineVue);
  };

  if (erreur) return <p className="px-4 py-6 text-sm text-muted-foreground">{t("indisponible")}</p>;
  if (!etat) return <Loader2 className="w-6 h-6 animate-spin mx-auto my-10 text-muted-foreground" />;

  /**
   * **L'écran de travail** prend toute la place à droite de la barre du LMS :
   * la planche et l'évaluation ont besoin de tout l'espace. Revenir ramène à
   * la liste, relue — ses comptes ont changé.
   */
  if (travail) {
    const revenir = () => {
      setTravail(null);
      if (travail.demandee) depuis.revenir();
      void charger(lundi);
    };
    const entete = (partir: (suite: () => void) => void) => (
      <BarreDeTravail titre={travail.titre} vue={travail.vue} onRevenir={() => partir(revenir)} onVue={(vue) => partir(() => setTravail({ ...travail, vue }))} />
    );
    const cle = `${travail.creneauId}|${travail.semaine}|${travail.vue}`;
    return travail.vue === "planche" ? (
      <LmsPlanche key={cle} creneauId={travail.creneauId} semaine={travail.semaine} entete={entete} onFerme={revenir} />
    ) : (
      <LmsEvaluation key={cle} creneauId={travail.creneauId} semaine={travail.semaine} entete={entete} onFerme={revenir} />
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 space-y-6">
      {carte && <FenetreDeLEleve personneId={carte} onFerme={() => setCarte(null)} />}
      <h2 className="hidden md:block text-lg font-semibold truncate">{titre}</h2>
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
                    <li key={c.id} className="flex flex-col gap-2.5 px-3 py-3 text-sm sm:flex-row sm:items-center sm:gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                          <span className="tabular-nums font-semibold">{heure(c.debut)}–{heure(c.fin)}</span>
                          <span className="font-medium">{c.classe}</span>
                          {c.matiere && <span>{c.matiere}</span>}
                          {c.groupe && <span className="text-muted-foreground">{c.groupe}</span>}
                          {c.salle && <span className="text-muted-foreground">{c.salle}</span>}
                          {c.nature === "simulation" && <span className="text-xs text-muted-foreground">{t("colles_simulation")}</span>}
                        </div>
                        {c.eleves.length > 0 && (
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {c.eleves.map((e, i) => (
                              <span key={e.id}>
                                {i > 0 && ", "}
                                <button type="button" onClick={() => setCarte(e.id)} title={t("colles_carte_de_l_eleve")} className="hover:text-foreground hover:underline">
                                  {e.nom}
                                </button>
                              </span>
                            ))}
                          </p>
                        )}
                      </div>
                      {c.creneauId && (() => {
                        const ouvrir = (vue: Vue) => setTravail({ creneauId: c.creneauId as string, semaine: lundiDe(jourDe(c.debut)), titre: titreDe(c), vue });
                        // Le geste qui vient : préparer avant le jour de la colle, évaluer ensuite, jusqu'à la clôture.
                        const avant = jourDe(c.debut) > etat.aujourdhui;
                        return (
                          <div className="grid shrink-0 grid-cols-2 gap-2">
                            <Geste
                              icone={FileText}
                              libelle={t("planche")}
                              donnee={`${c.planches}/${c.eleves.length}`}
                              titre={t("colles_planches_compte")}
                              principal={avant}
                              onClick={() => ouvrir("planche")}
                            />
                            <Geste
                              icone={ClipboardCheck}
                              libelle={t("evaluer")}
                              donnee={c.close ? <Check className="w-3.5 h-3.5" aria-label={t("colles_close")} /> : `${c.evaluees}/${c.eleves.length}`}
                              titre={c.close ? t("colles_close") : t("colles_evaluees_compte")}
                              principal={!avant && !c.close}
                              onClick={() => ouvrir("evaluation")}
                            />
                          </div>
                        );
                      })()}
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

/**
 * **Un geste de la liste** (0.22.5) : assez grand pour le doigt, avec la donnée
 * qui dit où il en est. Celui qui vient est plein, l'autre reste discret.
 */
function Geste({
  icone: Icone,
  libelle,
  donnee,
  titre,
  principal,
  onClick,
}: {
  icone: LucideIcon;
  libelle: string;
  donnee: React.ReactNode;
  titre: string;
  principal: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex min-w-[8.5rem] items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
        principal ? "bg-primary text-primary-foreground hover:bg-primary/90" : "border border-border bg-background hover:bg-muted"
      )}
    >
      <Icone className="w-4 h-4" />
      {libelle}
      <span title={titre} className={cn("inline-flex items-center rounded px-1.5 py-0.5 text-xs tabular-nums", principal ? "bg-primary-foreground/20" : "bg-muted text-muted-foreground")}>
        {donnee}
      </span>
    </button>
  );
}

/**
 * **La barre de l'écran de travail** (0.22.5) : revenir à *Mes colles*, la
 * colle, et passer de sa planche à son évaluation sans repasser par la liste.
 * Chaque geste part par l'écran ouvert, qui enregistre d'abord.
 */
function BarreDeTravail({ titre, vue, onRevenir, onVue }: { titre: string; vue: Vue; onRevenir: () => void; onVue: (vue: Vue) => void }) {
  const t = useTranslations("lms");
  const onglet = (v: Vue, Icone: LucideIcon, libelle: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={vue === v}
      onClick={() => vue !== v && onVue(v)}
      className={cn(
        "inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-sm",
        vue === v ? "bg-primary text-primary-foreground font-medium" : "text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      <Icone className="w-4 h-4" />
      {libelle}
    </button>
  );
  return (
    <header className="flex shrink-0 items-center gap-2 border-b border-border bg-background px-2 py-2 sm:px-4">
      <button type="button" onClick={onRevenir} title={t("mes_colles")} aria-label={t("mes_colles")} className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
        <ArrowLeft className="w-4 h-4" />
        <span className="hidden sm:inline">{t("mes_colles")}</span>
      </button>
      <h2 className="min-w-0 flex-1 truncate text-sm font-semibold sm:text-base">{titre}</h2>
      <div role="tablist" className="flex shrink-0 gap-0.5 rounded-md border border-border p-0.5">
        {onglet("planche", FileText, t("planche"))}
        {onglet("evaluation", ClipboardCheck, t("evaluer"))}
      </div>
    </header>
  );
}
