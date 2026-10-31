"use client";

import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useCallback, useEffect, useState } from "react";
import { useDepuisLaListe } from "@/components/taches/depuis-la-liste";
import { useTranslations } from "next-intl";
import { Check, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { jourDecale } from "@/lib/sis/recurrence";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { TexteDeMessage } from "@/components/fils/texte";
import { ChampDeNotions, type Notion } from "@/components/lms/champ-de-notions";
import { convertir, EditeurDeTexte, enMarkdown, type ModeDeTexte } from "@/components/lms/editeur-de-texte";

/**
 * **Le programme de colle de la semaine** (chantier 0.28) — au professeur de
 * la matière dans la classe. La semaine visée d'abord : la suivante. Le
 * titre et les entrées du corpus (le champ du cahier), le détail dessous ;
 * *Publier* le rend visible aux élèves et aux colleurs. Publié, il se fige
 * le lundi de sa semaine (0.10.6) : il se lit, sans s'éditer.
 */
interface Cours {
  classeId: string;
  classe: string;
  matiereId: string;
  matiere: string;
}

export interface ProgrammeDeColle {
  notions: Notion[];
  mode: ModeDeTexte;
  details: string;
}

interface Reponse {
  aujourdhui: string;
  semaine: string;
  cours: Cours[];
  classeId?: string;
  matiereId?: string;
  fige?: boolean;
  programme: (ProgrammeDeColle & { publieLe: string; modifieLe: string | null }) | null;
}

const jj_mm = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

/** **Le programme, en lecture** — la planche du colleur, *Mes colles* de l'élève. */
export function ProgrammeLu({ programme, className }: { programme: ProgrammeDeColle; className?: string }) {
  return (
    <div className={cn("space-y-1.5 text-sm", className)}>
      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
        {programme.notions.map((n, i) => (
          <span key={i} className={cn("min-w-0 [&_p]:inline", (i === 0 || n.genre === "titre") && "font-medium")}>
            <TexteDeMessage texte={n.texte} />
          </span>
        ))}
      </div>
      {programme.details.trim() !== "" && <TexteDeMessage texte={enMarkdown(programme.mode, programme.details)} />}
    </div>
  );
}

export function LmsProgrammeDeColle({ titre }: { titre: string }) {
  const t = useTranslations("lms");
  const ts = useTranslations("sis");
  const { dialogProps: avertissement, confirm: avertir } = useConfirmDialog();
  const [etat, setEtat] = useState<Reponse | null>(null);
  const [erreur, setErreur] = useState(false);
  const [choix, setChoix] = useState<{ classeId: string; matiereId: string; semaine: string } | null>(null);
  const [notions, setNotions] = useState<Notion[]>([]);
  const [mode, setMode] = useState<ModeDeTexte>("riche");
  const [details, setDetails] = useState("");
  const [version, setVersion] = useState(0);
  const [change, setChange] = useState(false);
  const [envoi, setEnvoi] = useState<"repos" | "en_cours" | "fait" | "echec">("repos");

  const charger = useCallback(async (c: typeof choix) => {
    const q = c ? `?classe=${encodeURIComponent(c.classeId)}&matiere=${encodeURIComponent(c.matiereId)}&semaine=${c.semaine}` : "";
    try {
      const r = await apiFetch(`/api/lms/colles/programme${q}`, { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return setErreur(true);
      const frais = (await r.json()) as Reponse;
      setEtat(frais);
      setNotions(frais.programme?.notions ?? []);
      setMode(frais.programme?.mode ?? "riche");
      setDetails(frais.programme?.details ?? "");
      setVersion((v) => v + 1);
      setChange(false);
      setEnvoi("repos");
      if (!c && frais.classeId && frais.matiereId) setChoix({ classeId: frais.classeId, matiereId: frais.matiereId, semaine: frais.semaine });
    } catch {
      setErreur(true);
    }
  }, []);

  // `?classe=…&matiere=…&semaine=…` : une tâche de *Mes tâches* vise ce cours et cette semaine (0.29).
  const depuis = useDepuisLaListe();
  const [classeDemandee, matiereDemandee, semaineDemandee] = [depuis.parametre("classe"), depuis.parametre("matiere"), depuis.parametre("semaine")];
  useEffect(() => {
    const demande =
      classeDemandee && matiereDemandee && semaineDemandee && /^\d{4}-\d{2}-\d{2}$/.test(semaineDemandee)
        ? { classeId: classeDemandee, matiereId: matiereDemandee, semaine: semaineDemandee }
        : null;
    if (demande) setChoix(demande);
    void charger(demande);
  }, [charger, classeDemandee, matiereDemandee, semaineDemandee]);

  const aller = (c: NonNullable<typeof choix>) => {
    if (change && !window.confirm(t("programme_abandonner"))) return;
    setChoix(c);
    void charger(c);
  };

  const changerDeMode = (voulu: ModeDeTexte) => {
    if (voulu === mode) return;
    const w = convertir(details, voulu);
    if (!w.fidele && !window.confirm(t("planche_vers_riche"))) return;
    setDetails(w.source);
    setMode(voulu);
    setVersion((v) => v + 1);
    setChange(true);
  };

  const publier = async () => {
    if (!choix) return;
    // Publier envoie un avis aux élèves : il ne se reprend pas (0.96).
    if (!(await avertir({ title: t("programme_avertir_titre"), message: t("programme_avertir"), confirmText: t("programme_publier") }))) return;
    setEnvoi("en_cours");
    try {
      const r = await apiFetch("/api/lms/colles/programme", {
        method: "PUT",
        headers: { ...getActiveAccountSlotHeaders(), "content-type": "application/json" },
        body: JSON.stringify({ ...choix, notions, mode, details }),
      });
      // Figé entre-temps (minuit passé) : la relecture le montre tel.
      if (r.status === 409) return void charger(choix);
      if (!r.ok) return setEnvoi("echec");
      await charger(choix);
      setEnvoi("fait");
    } catch {
      setEnvoi("echec");
    }
  };

  if (erreur) return <p className="px-4 py-6 text-sm text-muted-foreground">{t("indisponible")}</p>;
  if (!etat) return <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />;
  if (!etat.cours.length || !choix) return <p className="px-4 py-6 text-sm text-muted-foreground">{t("programme_aucun_cours")}</p>;

  const publie = etat.programme;
  // Une heure murale du centre, rendue par le serveur : elle se lit telle quelle.
  const quand = (mural: string) => `${jj_mm(mural)} ${mural.slice(11, 16)}`;

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-4">
      <ConfirmDialog {...avertissement} />
      <h2 className="hidden md:block text-lg font-semibold truncate">{titre}</h2>
      <div className="flex flex-wrap items-center gap-2">
        {etat.cours.length > 1 ? (
          <select
            value={`${choix.classeId}|${choix.matiereId}`}
            onChange={(e) => {
              const [classeId, matiereId] = e.target.value.split("|");
              aller({ ...choix, classeId, matiereId });
            }}
            aria-label={t("programme_cours")}
            className="rounded-md border border-border bg-background px-2 py-1.5 text-sm"
          >
            {etat.cours.map((c) => (
              <option key={`${c.classeId}|${c.matiereId}`} value={`${c.classeId}|${c.matiereId}`}>
                {c.classe} · {c.matiere}
              </option>
            ))}
          </select>
        ) : (
          <span className="text-sm font-medium">
            {etat.cours[0].classe} · {etat.cours[0].matiere}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={() => aller({ ...choix, semaine: jourDecale(choix.semaine, -7) })} title={ts("semaine_precedente")} aria-label={ts("semaine_precedente")} className="rounded p-1.5 hover:bg-muted">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[7.5rem] text-center text-sm tabular-nums">{t("programme_semaine_du", { jour: jj_mm(choix.semaine) })}</span>
          <button type="button" onClick={() => aller({ ...choix, semaine: jourDecale(choix.semaine, 7) })} title={ts("semaine_suivante")} aria-label={ts("semaine_suivante")} className="rounded p-1.5 hover:bg-muted">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {etat.fige && publie ? (
        <section className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span title={t("programme_fige_titre")} className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
              {t("programme_fige")}
            </span>
            <span className="text-xs tabular-nums text-muted-foreground">
              {t("programme_publie_le", { quand: quand(publie.publieLe) })}
              {publie.modifieLe && ` · ${t("programme_modifie_le", { quand: quand(publie.modifieLe) })}`}
            </span>
          </div>
          <ProgrammeLu programme={publie} />
        </section>
      ) : (
        <>
        <section className="space-y-1">
          <h3 className="text-xs font-medium text-muted-foreground">{t("programme_titre")}</h3>
          <ChampDeNotions key={`n-${version}`} classeId={choix.classeId} matiereId={choix.matiereId} notions={notions} onChange={(n) => { setNotions(n); setChange(true); setEnvoi("repos"); }} />
        </section>

        <section className="space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-medium text-muted-foreground">{t("programme_details")}</h3>
            <div role="tablist" className="inline-flex rounded-md border border-border p-0.5 text-xs">
              {(["riche", "markdown"] as ModeDeTexte[]).map((m) => (
                <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => changerDeMode(m)} className={cn("rounded px-2 py-0.5", mode === m ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
                  {t(`planche_mode_${m}`)}
                </button>
              ))}
            </div>
          </div>
          <EditeurDeTexte key={`d-${version}`} mode={mode} source={details} onChange={(v) => { setDetails(v); setChange(true); setEnvoi("repos"); }} />
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={() => void publier()} disabled={notions.length === 0 || envoi === "en_cours" || (!change && !!publie)} title={notions.length === 0 ? t("programme_titre_requis") : undefined}>
            {envoi === "en_cours" && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            {envoi === "fait" && <Check className="mr-1.5 h-4 w-4" />}
            {publie ? t("programme_mettre_a_jour") : t("programme_publier")}
          </Button>
          {envoi === "echec" && <span className="text-sm text-destructive">{t("cahier_echec")}</span>}
          {publie && (
            <span className="text-xs tabular-nums text-muted-foreground">
              {t("programme_publie_le", { quand: quand(publie.publieLe) })}
              {publie.modifieLe && ` · ${t("programme_modifie_le", { quand: quand(publie.modifieLe) })}`}
            </span>
          )}
        </div>
        </>
      )}
    </div>
  );
}
