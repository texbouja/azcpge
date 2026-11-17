"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { Check, Loader2, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { usePreambule } from "@/hooks/use-preambule";
import { TexteEnLigne } from "@/components/lms/texte-en-ligne";
import { questionsDe, type Definition } from "@/lib/formulaires/questions";
import type { FormulaireDuRepondant } from "@/lib/formulaires/en-base";
import { cn } from "@/lib/utils";

/** SurveyJS ne se charge qu'ici, à l'ouverture d'un formulaire (0.68). */
const Surface = dynamic(() => import("@/components/formulaires/surface-surveyjs"), {
  ssr: false,
  loading: () => <Loader2 className="mx-auto my-8 h-5 w-5 animate-spin text-muted-foreground" />,
});

/** `AAAA-MM-JJ HH:MM`, à l'heure du centre que la route a déjà posée. */
export const dateCourte = (iso: string | null, fuseau: string, locale: string) =>
  iso ? new Intl.DateTimeFormat(locale, { timeZone: fuseau, dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "";

/**
 * **Remplir un formulaire** (chantier 0.68) — ce qu'en voit qui répond : le
 * formulaire, sa réponse, et la correction d'un quiz quand elle lui est due.
 */
export function Remplir({ id, fuseau, onRepondu }: { id: string; fuseau: string; onRepondu?: () => void }) {
  const t = useTranslations("formulaires");
  const locale = useLocale();
  const macros = usePreambule();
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

  const lecture = f.etat !== "ouvert" || (f.aRepondu && !f.modifiable);
  const corrige = f.reponse?.parQuestion;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <TexteEnLigne as="h2" texte={f.titre} className="text-lg font-semibold" />
        <span className="text-xs text-muted-foreground">
          {f.etat === "a_venir" ? t("ouvre_le_date", { date: dateCourte(f.ouvreLe, fuseau, locale) }) : f.fermeLe ? t(f.etat === "ferme" ? "ferme_date" : "ferme_le_date", { date: dateCourte(f.fermeLe, fuseau, locale) }) : ""}
        </span>
        {f.anonyme && <span className="text-xs text-muted-foreground">{t("anonyme")}</span>}
        {f.aRepondu && <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400"><Check className="h-3.5 w-3.5" />{t("repondu")}</span>}
        {f.reponse?.note !== null && f.reponse?.note !== undefined && (
          <span className="ms-auto rounded bg-primary/10 px-2 py-0.5 text-sm font-semibold tabular-nums text-primary">{t("note", { note: f.reponse.note, bonnes: f.reponse.bonnes ?? 0, total: f.reponse.total ?? 0 })}</span>
        )}
      </div>
      {envoi === "refuse" && <p role="alert" className="text-sm text-destructive">{t("envoi_refuse")}</p>}
      {f.etat === "a_venir" ? null : f.anonyme && f.aRepondu ? (
        <p className="text-sm text-muted-foreground">{t("anonyme_merci")}</p>
      ) : corrige ? (
        <Correction definition={f.definition} donnees={f.reponse?.donnees ?? {}} parQuestion={corrige} />
      ) : (
        <Surface definition={f.definition} donnees={f.reponse?.donnees ?? null} lecture={lecture} langue={locale} macros={macros} libelleEnvoyer={t(f.aRepondu ? "renvoyer" : "envoyer")} onEnvoyer={envoyer} />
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
