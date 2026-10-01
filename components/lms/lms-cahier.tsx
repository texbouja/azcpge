"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, Pencil, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { Superposition } from "@/components/sis/superposition";
import { TexteDeMessage } from "@/components/fils/texte";
import { convertir, EditeurDeTexte, enMarkdown, type ModeDeTexte } from "@/components/lms/editeur-de-texte";

/**
 * **Le cahier de textes d'un cours** (chantier 0.25, lots 2 et 3) — une frise,
 * la séance la plus récente en tête : ce qui a été fait, ce qui est donné et
 * pour quand. Une séance passée sans entrée se voit : c'est ce que la
 * direction contrôle.
 *
 * Le professeur écrit les séances qu'il tient, en texte riche ou en Markdown
 * (l'éditeur de la planche) ; l'entrée s'enregistre au fil de la saisie,
 * visible aussitôt, toujours modifiable (Sadik, 1ᵉʳ oct.). La direction lit.
 */
interface Entree {
  mode: ModeDeTexte;
  contenu: string;
  travail: string;
  travailPour: string | null;
  modifieeLe: string;
}

interface Seance {
  id: string;
  type: string;
  /** Heures murales, `AAAA-MM-JJ HH:MM:SS`. */
  debut: string;
  fin: string;
  groupe: string | null;
  ecrire: boolean;
  echeance: string | null;
  entree: Entree | null;
}

interface Cahier {
  maintenant: string;
  compte: { passees: number; sansEntree: number };
  seances: Seance[];
}

/** Ce que la frise montre de l'avenir : une semaine, pour préparer. */
const JOURS_A_VENIR = 7;

/** Un jour mural, avancé de n jours — en UTC, la seule zone qu'aucune base n'a fausse. */
function plusJours(jour: string, n: number): string {
  const d = new Date(Date.UTC(+jour.slice(0, 4), +jour.slice(5, 7) - 1, +jour.slice(8, 10) + n));
  return d.toISOString().slice(0, 10);
}

function jourEnMots(jour: string, locale: string): string {
  const d = new Date(Date.UTC(+jour.slice(0, 4), +jour.slice(5, 7) - 1, +jour.slice(8, 10)));
  return new Intl.DateTimeFormat(locale, { timeZone: "UTC", weekday: "short", day: "2-digit", month: "2-digit" }).format(d);
}

export function LmsCahier({ classeId, matiereId }: { classeId: string; matiereId: string }) {
  const t = useTranslations("lms");
  const locale = useLocale();
  const [cahier, setCahier] = useState<Cahier | null>(null);
  const [erreur, setErreur] = useState(false);
  const [ouverte, setOuverte] = useState<Seance | null>(null);

  const charger = useCallback(async () => {
    const r = await apiFetch(`/api/lms/cahier?classe=${encodeURIComponent(classeId)}&matiere=${encodeURIComponent(matiereId)}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setErreur(true);
    setCahier((await r.json()) as Cahier);
    setErreur(false);
  }, [classeId, matiereId]);

  useEffect(() => {
    void charger();
  }, [charger]);

  if (!cahier)
    return <div className="py-10 text-center">{erreur ? <button type="button" onClick={() => void charger()} className="text-sm underline">{t("reessayer")}</button> : <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />}</div>;

  const aujourdhui = cahier.maintenant.slice(0, 10);
  const borne = plusJours(aujourdhui, JOURS_A_VENIR);
  const maintenant = cahier.maintenant.replace("T", " ");
  const visibles = cahier.seances.filter((s) => s.debut.slice(0, 10) <= borne);

  return (
    <div className="space-y-4">
      <p className="flex gap-4 text-sm tabular-nums text-muted-foreground">
        <span>{t("cahier_seances", { n: cahier.compte.passees })}</span>
        <span className={cn(cahier.compte.sansEntree > 0 && "font-medium text-destructive")}>{t("cahier_sans_entree", { n: cahier.compte.sansEntree })}</span>
      </p>
      {visibles.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("cahier_vide")}</p>
      ) : (
        <ol className="relative space-y-4 border-l border-border pl-5">
          {visibles.map((s) => {
            const avenir = s.debut.slice(0, 16) > maintenant;
            const manque = !avenir && !s.entree && s.fin.slice(0, 16) <= maintenant;
            return (
              <li key={s.id} className="relative">
                <span
                  className={cn(
                    "absolute -left-[1.6rem] top-1.5 h-2.5 w-2.5 rounded-full border-2",
                    s.entree ? "border-primary bg-primary" : manque ? "border-destructive bg-background" : "border-border bg-background"
                  )}
                />
                <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
                  <span className="font-semibold capitalize">{jourEnMots(s.debut, locale)}</span>
                  <span className="tabular-nums text-muted-foreground">{`${s.debut.slice(11, 16)}–${s.fin.slice(11, 16)}`}</span>
                  {s.type === "tp" && <span className="rounded bg-muted px-1.5 text-xs">{s.groupe ? `TP · ${s.groupe}` : "TP"}</span>}
                  {s.ecrire && (
                    <button type="button" onClick={() => setOuverte(s)} title={t("cahier_ecrire")} className="ml-auto rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                {s.entree ? (
                  <div className={cn("mt-1 space-y-2", avenir && "opacity-80")}>
                    {s.entree.contenu && <TexteDeMessage texte={enMarkdown(s.entree.mode, s.entree.contenu)} />}
                    {s.entree.travail && (
                      <div className="rounded-md border border-border bg-muted/30 px-3 py-2">
                        <p className="mb-1 text-xs font-medium text-muted-foreground">
                          {t("cahier_travail")}
                          {s.entree.travailPour && <span className="ml-1 tabular-nums">· {t("cahier_pour", { jour: jourEnMots(s.entree.travailPour, locale) })}</span>}
                        </p>
                        <TexteDeMessage texte={enMarkdown(s.entree.mode, s.entree.travail)} />
                      </div>
                    )}
                  </div>
                ) : (
                  manque && <p className="mt-0.5 text-xs text-destructive">{t("cahier_manque")}</p>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {ouverte && <EntreeDuCahier seance={ouverte} onFerme={() => { setOuverte(null); void charger(); }} />}
    </div>
  );
}

/** L'entrée d'une séance, en fenêtre : enregistrée au fil de la saisie, et à la fermeture. */
function EntreeDuCahier({ seance, onFerme }: { seance: Seance; onFerme: () => void }) {
  const t = useTranslations("lms");
  const locale = useLocale();
  const [mode, setMode] = useState<ModeDeTexte>(seance.entree?.mode ?? "riche");
  const [contenu, setContenu] = useState(seance.entree?.contenu ?? "");
  const [travail, setTravail] = useState(seance.entree?.travail ?? "");
  const [pour, setPour] = useState(seance.entree?.travailPour ?? seance.echeance ?? "");
  const [etat, setEtat] = useState<"enregistree" | "a_enregistrer" | "enregistrement" | "echec">("enregistree");
  // La version affichée par les éditeurs : changer de mode les remonte.
  const [version, setVersion] = useState(0);
  const dernier = useRef({ mode, contenu, travail, pour });
  dernier.current = { mode, contenu, travail, pour };

  const enregistrer = useCallback(async () => {
    setEtat("enregistrement");
    const e = dernier.current;
    const r = await apiFetch(`/api/lms/cahier/${seance.id}`, {
      method: "PUT",
      headers: { ...getActiveAccountSlotHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({ mode: e.mode, contenu: e.contenu, travail: e.travail, travailPour: e.pour || null })
    }).catch(() => null);
    // Une frappe pendant l'envoi reste à enregistrer : on ne la marque pas faite.
    const rattrape = dernier.current !== e && JSON.stringify(dernier.current) !== JSON.stringify(e);
    setEtat(!r?.ok ? "echec" : rattrape ? "a_enregistrer" : "enregistree");
    return !!r?.ok;
  }, [seance.id]);

  // Un brouillon s'enregistre seul, une seconde et demie après la dernière frappe.
  useEffect(() => {
    if (etat !== "a_enregistrer") return;
    const minuterie = setTimeout(() => void enregistrer(), 1500);
    return () => clearTimeout(minuterie);
  }, [etat, contenu, travail, pour, mode, enregistrer]);

  const change = () => setEtat("a_enregistrer");

  const changerDeMode = (voulu: ModeDeTexte) => {
    if (voulu === mode) return;
    const c = convertir(contenu, voulu);
    const w = convertir(travail, voulu);
    if ((!c.fidele || !w.fidele) && !window.confirm(t("planche_vers_riche"))) return;
    setContenu(c.source);
    setTravail(w.source);
    setMode(voulu);
    setVersion((v) => v + 1);
    change();
  };

  const fermer = async () => {
    if (etat === "a_enregistrer" || etat === "echec") await enregistrer();
    onFerme();
  };

  return (
    <Superposition>
      <div role="dialog" aria-modal="true" className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-lg border border-border bg-background shadow-lg">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold capitalize">{`${jourEnMots(seance.debut, locale)} · ${seance.debut.slice(11, 16)}–${seance.fin.slice(11, 16)}`}</h2>
            {seance.type === "tp" && <p className="text-xs text-muted-foreground">{seance.groupe ? `TP · ${seance.groupe}` : "TP"}</p>}
          </div>
          <span className="text-xs text-muted-foreground">
            {etat === "enregistrement" ? t("planche_enregistrement") : etat === "enregistree" ? t("planche_enregistree") : etat === "echec" ? t("cahier_echec") : ""}
          </span>
          <button type="button" onClick={() => void fermer()} title={t("fermer")} className="rounded p-1 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3">
          <div role="tablist" className="inline-flex rounded-md border border-border p-0.5 text-sm">
            {(["riche", "markdown"] as ModeDeTexte[]).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => changerDeMode(m)} className={cn("rounded px-3 py-1", mode === m ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
                {t(`planche_mode_${m}`)}
              </button>
            ))}
          </div>
          <section className="space-y-1">
            <h3 className="text-xs font-medium text-muted-foreground">{t("cahier_contenu")}</h3>
            <EditeurDeTexte key={`c-${version}`} mode={mode} source={contenu} onChange={(v) => { setContenu(v); change(); }} />
          </section>
          <section className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs font-medium text-muted-foreground">{t("cahier_travail")}</h3>
              <label className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
                {t("cahier_pour_champ")}
                <input type="date" value={pour} onChange={(e) => { setPour(e.target.value); change(); }} className="rounded border border-border bg-background px-1.5 py-0.5 text-xs text-foreground" />
              </label>
            </div>
            <EditeurDeTexte key={`t-${version}`} mode={mode} source={travail} onChange={(v) => { setTravail(v); change(); }} />
          </section>
        </div>
      </div>
    </Superposition>
  );
}
