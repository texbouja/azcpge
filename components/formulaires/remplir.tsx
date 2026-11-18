"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { Check, Loader2, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { usePreambule } from "@/hooks/use-preambule";
import { TexteEnLigne } from "@/components/lms/texte-en-ligne";
import { TexteMarkdown } from "@/components/lms/texte-markdown";
import { questionsDe, type Definition } from "@/lib/formulaires/questions";
import type { FormulaireDuRepondant } from "@/lib/formulaires/en-base";
import { cn } from "@/lib/utils";

/** SurveyJS ne se charge qu'ici, à l'ouverture d'un formulaire (0.68). */
const Surface = dynamic(() => import("@/components/formulaires/surface-surveyjs"), {
  ssr: false,
  loading: () => <Loader2 className="mx-auto my-8 h-5 w-5 animate-spin text-muted-foreground" />,
});

/** `18/11 12:00` — l'heure murale du centre, telle que la route l'a posée ; aucun fuseau ici. */
export const dateCourte = (mural: string | null) => (mural ? `${mural.slice(8, 10)}/${mural.slice(5, 7)} ${mural.slice(11, 16)}` : "");

/**
 * **Remplir un formulaire** (chantier 0.68) — ce qu'en voit qui répond : le
 * formulaire, sa réponse, et la correction d'un quiz quand elle lui est due.
 */
export function Remplir({ id, onRepondu }: { id: string; onRepondu?: () => void }) {
  const t = useTranslations("formulaires");
  const [f, setF] = useState<FormulaireDuRepondant | null | "erreur">(null);
  const [envoi, setEnvoi] = useState<"refuse" | null>(null);

  const charger = useCallback(async () => {
    const r = await apiFetch(`/api/formulaires/${id}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setF("erreur");
    setF(((await r.json()) as { formulaire: FormulaireDuRepondant }).formulaire);
  }, [id]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const envoyer = useCallback(
    async (donnees: Record<string, unknown>) => {
      setEnvoi(null);
      const r = await apiFetch(`/api/formulaires/${id}/reponse`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ donnees }),
      }).catch(() => null);
      if (!r?.ok) {
        setEnvoi("refuse");
        return false;
      }
      await charger();
      onRepondu?.();
      return true;
    },
    [id, charger, onRepondu]
  );

  if (f === null) return <Loader2 className="mx-auto my-8 h-5 w-5 animate-spin text-muted-foreground" />;
  if (f === "erreur") return <p role="alert" className="p-4 text-sm text-destructive">{t("introuvable")}</p>;
  return <Copie f={f} refuse={envoi === "refuse"} onEnvoyer={envoyer} />;
}

/**
 * **La copie de qui répond** — l'accueil d'un quiz, le formulaire, la
 * correction quand elle est due. Sert l'élève, et l'essai de qui l'écrit.
 */
export function Copie({ f, refuse, onEnvoyer, avant }: { f: FormulaireDuRepondant; refuse?: boolean; onEnvoyer: (donnees: Record<string, unknown>) => Promise<boolean>; avant?: ReactNode }) {
  const t = useTranslations("formulaires");
  const locale = useLocale();
  const macros = usePreambule();
  const [commence, setCommence] = useState(false);

  const lecture = f.etat !== "ouvert" || (f.aRepondu && !f.modifiable);
  const corrige = f.reponse?.parQuestion;
  // L'accueil d'un quiz (0188) : avant la première question, tant qu'il n'y a ni copie ni correction.
  const accueil = f.nature === "quiz" && !f.aRepondu && !corrige && !commence;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <TexteEnLigne as="h2" texte={f.titre} className="text-lg font-semibold" />
        <span className="text-xs text-muted-foreground">
          {f.etat === "a_venir" ? t("ouvre_le_date", { date: dateCourte(f.ouvreLe) }) : f.fermeLe ? t(f.etat === "ferme" ? "ferme_date" : "ferme_le_date", { date: dateCourte(f.fermeLe) }) : ""}
        </span>
        {f.anonyme && <span className="text-xs text-muted-foreground">{t("anonyme")}</span>}
        {f.aRepondu && <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400"><Check className="h-3.5 w-3.5" />{t("repondu")}</span>}
        {f.reponse?.note !== null && f.reponse?.note !== undefined && (
          <span className="ms-auto rounded bg-primary/10 px-2 py-0.5 text-sm font-semibold tabular-nums text-primary">{f.reponse.points !== null && f.reponse.points !== undefined && f.reponse.bareme ? t("note_points", { note: f.reponse.note, points: f.reponse.points, bareme: f.reponse.bareme }) : t("note", { note: f.reponse.note, bonnes: f.reponse.bonnes ?? 0, total: f.reponse.total ?? 0 })}</span>
        )}
        {avant}
      </div>
      {refuse && <p role="alert" className="text-sm text-destructive">{t("envoi_refuse")}</p>}
      {accueil ? (
        <AccueilDuQuiz f={f} onCommencer={f.etat === "ouvert" ? () => setCommence(true) : undefined} />
      ) : f.etat === "a_venir" ? null : f.anonyme && f.aRepondu ? (
        <p className="text-sm text-muted-foreground">{t("anonyme_merci")}</p>
      ) : corrige ? (
        <Correction definition={f.definition} donnees={f.reponse?.donnees ?? {}} parQuestion={corrige} />
      ) : (
        <Surface definition={f.definition} donnees={f.reponse?.donnees ?? null} lecture={lecture} langue={locale} macros={macros} libelleEnvoyer={t(f.aRepondu ? "renvoyer" : "envoyer")} onEnvoyer={onEnvoyer} parQuestion={f.nature === "quiz"} />
      )}
    </div>
  );
}

/** **L'accueil d'un quiz** : sa description, ses prérequis, et de quoi commencer. */
function AccueilDuQuiz({ f, onCommencer }: { f: FormulaireDuRepondant; onCommencer?: () => void }) {
  const t = useTranslations("formulaires");
  return (
    <div className="space-y-4">
      <SectionsDuQuiz description={f.description} prerequis={f.prerequis} />
      <div className="flex flex-wrap items-center gap-3">
        {onCommencer && (
          <button type="button" onClick={onCommencer} className="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            {t("commencer")}
          </button>
        )}
        <span className="text-xs text-muted-foreground">{t("questions_n", { n: questionsDe(f.definition).length })}</span>
      </div>
    </div>
  );
}

/**
 * *Description* et *Prérequis* d'un quiz, ceux qui sont écrits — par la
 * chaîne de rendu des documents (0.68.1) : markdown, formules, encadrés.
 */
export function SectionsDuQuiz({ description, prerequis, compact = false }: { description: string | null; prerequis: string | null; compact?: boolean }) {
  const t = useTranslations("formulaires");
  const sections = ([["description", description], ["prerequis", prerequis]] as const).filter(([, texte]) => !!texte?.trim());
  if (!sections.length) return null;
  return (
    <div className={compact ? "space-y-0.5" : "space-y-4"}>
      {sections.map(([cle, texte]) =>
        compact ? (
          <div key={cle} className="flex min-w-0 items-baseline gap-1.5 text-xs text-muted-foreground">
            <span className="shrink-0 font-medium text-foreground/80">{t(cle)}</span>
            <TexteMarkdown texte={texte!} compact className="min-w-0 flex-1" />
          </div>
        ) : (
          <section key={cle} className="space-y-1">
            <h3 className="text-sm font-semibold">{t(cle)}</h3>
            <TexteMarkdown texte={texte!} className="text-sm" />
          </section>
        )
      )}
    </div>
  );
}

/** La correction : chaque question, juste ou non, sa réponse et la bonne. */
function Correction({ definition, donnees, parQuestion }: { definition: Definition; donnees: Record<string, unknown>; parQuestion: Record<string, boolean> }) {
  const t = useTranslations("formulaires");
  const valeur = (v: unknown) => (v === undefined || v === null || v === "" ? "—" : Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? t(v ? "vrai" : "faux") : String(v));
  return (
    <ol className="space-y-2">
      {questionsDe(definition).map((q, i) => {
        const juste = parQuestion[q.name];
        return (
          <li key={q.name} className={cn("rounded-md border p-3", juste === undefined ? "border-border" : juste ? "border-emerald-500/40" : "border-destructive/40")}>
            <div className="flex items-start gap-2">
              <span className="text-xs font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
              <TexteEnLigne texte={q.title ?? q.name} className="min-w-0 flex-1 max-w-[72ch] text-sm" />
              {juste !== undefined && (juste ? <Check className="h-4 w-4 flex-none text-emerald-600" /> : <X className="h-4 w-4 flex-none text-destructive" />)}
            </div>
            <p className="mt-1 ps-5 text-sm">
              <span className="text-muted-foreground">{t("ta_reponse")}</span> <TexteEnLigne texte={valeur(donnees[q.name])} />
            </p>
            {juste === false && (
              <p className="ps-5 text-sm">
                <span className="text-muted-foreground">{t("bonne_reponse")}</span> <TexteEnLigne texte={valeur(q.correctAnswer)} />
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
