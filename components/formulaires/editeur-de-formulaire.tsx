"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TexteEnLigne } from "@/components/lms/texte-en-ligne";
import { changerDeType, proprietesNeuves, type Reserve } from "@/lib/formulaires/edition";
import { cn } from "@/lib/utils";
import { TYPES_ADMIS, type Definition, type Question, type TypeDeQuestion } from "@/lib/formulaires/questions";

/**
 * **L'éditeur d'un formulaire** (chantier 0.68, lot 3) — il écrit le JSON de
 * SurveyJS, réduit aux types de la plateforme. L'énoncé et les choix
 * acceptent le markdown et les formules (`$…$`), rendus en dessous. En mode
 * quiz, chaque question qui s'y prête reçoit sa bonne réponse.
 */
export interface Reglages {
  titre: string;
  /** L'accueil d'un quiz (0188) : ce qu'il évalue, ce qu'il suppose acquis. */
  description: string;
  prerequis: string;
  anonyme: boolean;
  modifiable: boolean;
  correction: "aussitot" | "a_la_fermeture" | "jamais";
  /** Heure murale du centre, `AAAA-MM-JJTHH:MM`, ou vide. */
  ouvreLe: string;
  fermeLe: string;
}

const AVEC_CHOIX: TypeDeQuestion[] = ["radiogroup", "checkbox", "ranking"];
/** Ce qui se corrige : le reste se lit, sans note. */
const CORRIGEABLES: TypeDeQuestion[] = ["radiogroup", "checkbox", "boolean", "text"];

const nouveauNom = () => `q${Math.random().toString(36).slice(2, 8)}`;

function nouvelle(type: TypeDeQuestion): Question {
  return { type, name: nouveauNom(), title: "", ...proprietesNeuves(type) };
}

export function questionsEditables(d: Definition): Question[] {
  return [...(d.elements ?? []), ...(d.pages ?? []).flatMap((p) => p.elements ?? [])];
}

export function EditeurDeFormulaire({
  quiz,
  questions,
  onQuestions,
  reglages,
  onReglages,
  reserve,
  onReserve,
}: {
  quiz: boolean;
  questions: Question[];
  onQuestions: (q: Question[]) => void;
  reglages: Reglages;
  onReglages: (r: Reglages) => void;
  /** Ce que les changements de type ont mis de côté (0.68.1) : jamais enregistré. */
  reserve: Reserve;
  onReserve: (r: Reserve) => void;
}) {
  const t = useTranslations("formulaires");
  const [aRetirer, setARetirer] = useState<number | null>(null);
  const champ = "w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm";

  const changer = (i: number, q: Partial<Question>) => onQuestions(questions.map((x, j) => (j === i ? { ...x, ...q } : x)));
  const deplacer = (i: number, d: -1 | 1) => {
    const l = [...questions];
    [l[i], l[i + d]] = [l[i + d], l[i]];
    onQuestions(l);
  };

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="space-y-0.5 sm:col-span-2">
          <span className="block text-xs text-muted-foreground">{t("titre")}</span>
          <input value={reglages.titre} onChange={(e) => onReglages({ ...reglages, titre: e.target.value })} maxLength={200} className={champ} />
        </label>
        {quiz &&
          (["description", "prerequis"] as const).map((cle) => (
            <label key={cle} className="space-y-0.5 sm:col-span-2">
              <span className="block text-xs text-muted-foreground">{t(cle)}</span>
              <textarea dir="auto" value={reglages[cle]} onChange={(e) => onReglages({ ...reglages, [cle]: e.target.value })} rows={3} maxLength={4000} className={champ} />
              {reglages[cle].includes("$") && <TexteEnLigne texte={reglages[cle]} as="p" className="max-w-[72ch] whitespace-pre-wrap text-sm text-muted-foreground" />}
            </label>
          ))}
        <label className="space-y-0.5">
          <span className="block text-xs text-muted-foreground">{t("ouvre_le")}</span>
          <input type="datetime-local" value={reglages.ouvreLe} onChange={(e) => onReglages({ ...reglages, ouvreLe: e.target.value })} className={champ} />
        </label>
        <label className="space-y-0.5">
          <span className="block text-xs text-muted-foreground">{t("ferme_le")}</span>
          <input type="datetime-local" value={reglages.fermeLe} onChange={(e) => onReglages({ ...reglages, fermeLe: e.target.value })} className={champ} />
        </label>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm sm:col-span-2">
          {!quiz && (
            <label className="inline-flex items-center gap-2" title={t("anonyme_aide")}>
              <input type="checkbox" checked={reglages.anonyme} onChange={(e) => onReglages({ ...reglages, anonyme: e.target.checked, modifiable: e.target.checked ? false : reglages.modifiable })} />
              {t("anonyme")}
            </label>
          )}
          <label className={cn("inline-flex items-center gap-2", reglages.anonyme && "opacity-50")}>
            <input type="checkbox" checked={reglages.modifiable} disabled={reglages.anonyme} onChange={(e) => onReglages({ ...reglages, modifiable: e.target.checked })} />
            {t("modifiable")}
          </label>
          {quiz && (
            <label className="inline-flex items-center gap-2">
              {t("correction")}
              <select value={reglages.correction} onChange={(e) => onReglages({ ...reglages, correction: e.target.value as Reglages["correction"] })} className="rounded-md border border-border bg-background px-2 py-1 text-sm">
                <option value="aussitot">{t("correction_aussitot")}</option>
                <option value="a_la_fermeture">{t("correction_a_la_fermeture")}</option>
                <option value="jamais">{t("correction_jamais")}</option>
              </select>
            </label>
          )}
        </div>
      </section>

      <ol className="space-y-3">
        {questions.map((q, i) => (
          <li key={q.name} className="space-y-2 rounded-md border border-border p-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
              <select value={q.type} onChange={(e) => {
                  const suite = changerDeType(q, e.target.value as TypeDeQuestion, reserve);
                  onReserve(suite.reserve);
                  onQuestions(questions.map((x, j) => (j === i ? suite.question : x)));
                }} className="rounded-md border border-border bg-background px-2 py-1 text-xs">
                {TYPES_ADMIS.map((ty) => (
                  <option key={ty} value={ty}>
                    {t(`type_${ty}`)}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs">
                <input type="checkbox" checked={!!q.isRequired} onChange={(e) => changer(i, { isRequired: e.target.checked })} />
                {t("obligatoire")}
              </label>
              <span className="ms-auto flex items-center gap-0.5">
                <button type="button" onClick={() => deplacer(i, -1)} disabled={i === 0} aria-label={t("monter")} className="rounded p-1 hover:bg-muted disabled:opacity-30">
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => deplacer(i, 1)} disabled={i === questions.length - 1} aria-label={t("descendre")} className="rounded p-1 hover:bg-muted disabled:opacity-30">
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => setARetirer(i)} aria-label={t("retirer_question")} title={t("retirer_question")} className="rounded p-1 text-destructive hover:bg-destructive/10">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </span>
            </div>
            <textarea dir="auto" value={q.title ?? ""} onChange={(e) => changer(i, { title: e.target.value })} rows={2} placeholder={t("enonce")} className={champ} />
            {(q.title ?? "").includes("$") && <TexteEnLigne texte={q.title ?? ""} as="p" className="max-w-[72ch] text-sm text-muted-foreground" />}

            {AVEC_CHOIX.includes(q.type as TypeDeQuestion) && (
              <Choix q={q} quiz={quiz} onChange={(x) => changer(i, x)} />
            )}
            {q.type === "boolean" && quiz && (
              <div className="flex gap-4 text-sm">
                {[true, false].map((v) => (
                  <label key={String(v)} className="inline-flex items-center gap-1.5">
                    <input type="radio" checked={q.correctAnswer === v} onChange={() => changer(i, { correctAnswer: v })} />
                    {t(v ? "vrai" : "faux")}
                  </label>
                ))}
              </div>
            )}
            {q.type === "text" && (
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={q.inputType === "number"} onChange={(e) => changer(i, { inputType: e.target.checked ? "number" : undefined, tolerance: undefined })} />
                  {t("nombre")}
                </label>
                {quiz && (
                  <>
                    <label className="inline-flex items-center gap-1.5">
                      {t("bonne_reponse")}
                      <input
                        value={q.correctAnswer === undefined ? "" : String(q.correctAnswer)}
                        onChange={(e) => changer(i, { correctAnswer: e.target.value === "" ? undefined : q.inputType === "number" ? Number(e.target.value.replace(",", ".")) : e.target.value })}
                        className="w-28 rounded-md border border-border bg-background px-2 py-1 text-sm"
                      />
                    </label>
                    {q.inputType === "number" && (
                      <label className="inline-flex items-center gap-1.5" title={t("tolerance_aide")}>
                        ±
                        <input
                          value={q.tolerance === undefined ? "" : String(q.tolerance)}
                          onChange={(e) => changer(i, { tolerance: e.target.value === "" ? undefined : Number(e.target.value.replace(",", ".")) })}
                          className="w-20 rounded-md border border-border bg-background px-2 py-1 text-sm"
                        />
                      </label>
                    )}
                  </>
                )}
              </div>
            )}
            {q.type === "rating" && (
              <div className="flex items-center gap-2 text-sm">
                {t("echelle")}
                <input type="number" value={Number(q.rateMin ?? 1)} onChange={(e) => changer(i, { rateMin: Number(e.target.value) })} className="w-16 rounded-md border border-border bg-background px-2 py-1" />
                –
                <input type="number" value={Number(q.rateMax ?? 5)} onChange={(e) => changer(i, { rateMax: Number(e.target.value) })} className="w-16 rounded-md border border-border bg-background px-2 py-1" />
              </div>
            )}
            {quiz && !CORRIGEABLES.includes(q.type as TypeDeQuestion) && <p className="text-xs text-muted-foreground">{t("non_note")}</p>}
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap gap-1.5">
        {TYPES_ADMIS.map((ty) => (
          <button key={ty} type="button" onClick={() => onQuestions([...questions, nouvelle(ty)])} className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs hover:bg-muted">
            <Plus className="h-3 w-3" />
            {t(`type_${ty}`)}
          </button>
        ))}
      </div>

      <ConfirmDialog
        isOpen={aRetirer !== null}
        onClose={() => setARetirer(null)}
        onConfirm={() => {
          if (aRetirer !== null) onQuestions(questions.filter((_, j) => j !== aRetirer));
          setARetirer(null);
        }}
        title={t("retirer_question")}
        message={t("retirer_question_message", { n: (aRetirer ?? 0) + 1 })}
        confirmText={t("retirer_question")}
        variant="destructive"
      />
    </div>
  );
}

/** Les choix d'une question, et — en mode quiz — la ou les bonnes. */
function Choix({ q, quiz, onChange }: { q: Question; quiz: boolean; onChange: (q: Partial<Question>) => void }) {
  const t = useTranslations("formulaires");
  const choix = (q.choices as string[] | undefined) ?? [];
  const multiple = q.type === "checkbox";
  const [aRetirer, setARetirer] = useState<number | null>(null);
  const retirer = (j: number) => onChange({ choices: choix.filter((_, k) => k !== j), ...(bonnes.has(choix[j]) ? { correctAnswer: multiple ? [...bonnes].filter((x) => x !== choix[j]) : undefined } : {}) });
  const bonnes = new Set(Array.isArray(q.correctAnswer) ? (q.correctAnswer as string[]) : q.correctAnswer !== undefined ? [String(q.correctAnswer)] : []);
  const marquer = (c: string) => {
    if (multiple) {
      const n = new Set(bonnes);
      if (n.has(c)) n.delete(c);
      else n.add(c);
      onChange({ correctAnswer: choix.filter((x) => n.has(x)) });
    } else onChange({ correctAnswer: c });
  };
  return (
    <>
    <ul className="space-y-1.5">
      {choix.map((c, j) => (
        <li key={j} className="flex items-center gap-2">
          {quiz && q.type !== "ranking" && (
            <input type={multiple ? "checkbox" : "radio"} checked={bonnes.has(c)} disabled={!c} onChange={() => marquer(c)} title={t("bonne_reponse")} aria-label={t("bonne_reponse")} />
          )}
          <input
            dir="auto"
            value={c}
            onChange={(e) => {
              const l = [...choix];
              l[j] = e.target.value;
              // Une bonne réponse suit son choix quand on le corrige.
              const suit = bonnes.has(c) ? (multiple ? { correctAnswer: [...bonnes].map((x) => (x === c ? e.target.value : x)) } : { correctAnswer: e.target.value }) : {};
              onChange({ choices: l, ...suit });
            }}
            placeholder={t("choix_n", { n: j + 1 })}
            className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1 text-sm"
          />
          {c.includes("$") && <TexteEnLigne texte={c} className="text-sm text-muted-foreground" />}
          <button type="button" onClick={() => (c ? setARetirer(j) : retirer(j))} disabled={choix.length <= 2} aria-label={t("retirer_choix")} className="rounded p-1 hover:bg-muted disabled:opacity-30">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </li>
      ))}
      <li>
        <button type="button" onClick={() => onChange({ choices: [...choix, ""] })} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <Plus className="h-3 w-3" />
          {t("ajouter_choix")}
        </button>
      </li>
    </ul>
      <ConfirmDialog
        isOpen={aRetirer !== null}
        onClose={() => setARetirer(null)}
        onConfirm={() => {
          if (aRetirer !== null) retirer(aRetirer);
          setARetirer(null);
        }}
        title={t("retirer_choix")}
        message={aRetirer !== null ? choix[aRetirer] : ""}
        confirmText={t("retirer_choix")}
        variant="destructive"
      />
    </>
  );
}
