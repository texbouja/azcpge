"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useIsMobile } from "@/hooks/use-media-query";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, BetweenHorizontalEnd, BetweenHorizontalStart, CopyPlus, Plus, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TexteEnLigne } from "@/components/lms/texte-en-ligne";
import { TexteMarkdown } from "@/components/lms/texte-markdown";
import { changerDeType, deplacer, dupliquerLaQuestion, inserer, questionNeuve, retirer, type Reserve } from "@/lib/formulaires/edition";
import { MenuDesTypes } from "@/components/formulaires/menu-des-types";
import { cn } from "@/lib/utils";
import { TYPES_ADMIS, pointsDe, type Definition, type Question, type TypeDeQuestion } from "@/lib/formulaires/questions";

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

/** Un texte qui porte du balisage markdown ou une formule : son aperçu se montre. */
const BALISAGE = /[$*_`#>[\]|]|^\s*([-+]|\d+\.)\s|\n\s*\n/m;

/** Ce que l'éditeur modifie, d'un seul geste (0.68.1) : un geste, un pas d'historique. */
export interface EtatEdite {
  questions: Question[];
  reglages: Reglages;
  reserve: Reserve;
}
/** `cle` : le champ d'une frappe continue, que l'historique regroupe. */
export type Changer = (partiel: Partial<EtatEdite>, cle?: string | null) => void;

export function questionsEditables(d: Definition): Question[] {
  return [...(d.elements ?? []), ...(d.pages ?? []).flatMap((p) => p.elements ?? [])];
}

export function EditeurDeFormulaire({
  quiz,
  questions,
  reglages,
  reserve,
  onChanger,
  focaliser,
  onFocaliser,
  lecture = false,
}: {
  quiz: boolean;
  questions: Question[];
  reglages: Reglages;
  /** Ce que les changements de type ont mis de côté (0.68.1) : jamais enregistré. */
  reserve: Reserve;
  onChanger: Changer;
  /** La question à amener sous les yeux, son énoncé prêt à la frappe (une question insérée). */
  focaliser: string | null;
  onFocaliser: (nom: string | null) => void;
  /**
   * **En lecture** (0.68.2) : un quiz que l'on n'a pas écrit — la direction
   * le lit, seul son auteur l'écrit. Les champs se figent (`fieldset`
   * désactivé), les gestes de structure disparaissent.
   */
  lecture?: boolean;
}) {
  const t = useTranslations("formulaires");
  const mobile = useIsMobile();
  const [aRetirer, setARetirer] = useState<number | null>(null);
  const champ = "w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm";

  // Le barème : les points des questions qui ont une bonne réponse.
  const bareme = Math.round(questions.filter((q) => q.correctAnswer !== undefined && q.correctAnswer !== null && q.correctAnswer !== "").reduce((a, q) => a + pointsDe(q), 0) * 100) / 100;
  const changer = (i: number, q: Partial<Question>, cle: string | null = null) =>
    onChanger({ questions: questions.map((x, j) => (j === i ? { ...x, ...q } : x)) }, cle && `${questions[i].name}:${cle}`);
  const regler = (r: Partial<Reglages>, cle: string | null = null) => onChanger({ reglages: { ...reglages, ...r } }, cle && `reglages:${cle}`);
  const ajouter = (position: number, type: TypeDeQuestion) => {
    const q = questionNeuve(type, questions);
    onChanger({ questions: inserer(questions, position, q) });
    onFocaliser(q.name);
  };
  const dupliquer = (i: number) => {
    const { questions: l, copie } = dupliquerLaQuestion(questions, i);
    onChanger({ questions: l });
    onFocaliser(copie.name);
  };

  // Une question insérée vient sous les yeux, son énoncé prêt à la frappe.
  useEffect(() => {
    if (!focaliser) return;
    const zone = document.querySelector<HTMLTextAreaElement>(`[data-question="${focaliser}"] textarea`);
    if (zone) {
      zone.scrollIntoView?.({ block: "center", behavior: "smooth" });
      zone.focus({ preventScroll: true });
    }
    onFocaliser(null);
  }, [focaliser, onFocaliser]);

  return (
    <fieldset disabled={lecture} className="min-w-0 space-y-4">
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="space-y-0.5 sm:col-span-2">
          <span className="block text-xs text-muted-foreground">{t("titre")}</span>
          <input value={reglages.titre} onChange={(e) => regler({ titre: e.target.value }, "titre")} maxLength={200} className={champ} />
        </label>
        {quiz &&
          (["description", "prerequis"] as const).map((cle) => (
            <label key={cle} className="space-y-0.5 sm:col-span-2">
              <span className="block text-xs text-muted-foreground">{t(cle)}</span>
              <textarea dir="auto" value={reglages[cle]} onChange={(e) => regler({ [cle]: e.target.value }, cle)} rows={3} maxLength={4000} className={champ} />
              {/* L'aperçu, par la chaîne des documents (0.68.1), dès que le texte porte du balisage. */}
              {BALISAGE.test(reglages[cle]) && <TexteMarkdown texte={reglages[cle]} className="rounded-md border border-dashed border-border px-3 py-2 text-sm text-muted-foreground" />}
            </label>
          ))}
        <label className="space-y-0.5">
          <span className="block text-xs text-muted-foreground">{t("ouvre_le")}</span>
          <input type="datetime-local" value={reglages.ouvreLe} onChange={(e) => regler({ ouvreLe: e.target.value })} className={champ} />
        </label>
        <label className="space-y-0.5">
          <span className="block text-xs text-muted-foreground">{t("ferme_le")}</span>
          <input type="datetime-local" value={reglages.fermeLe} onChange={(e) => regler({ fermeLe: e.target.value })} className={champ} />
        </label>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm sm:col-span-2">
          {!quiz && (
            <label className="inline-flex items-center gap-2" title={t("anonyme_aide")}>
              <input type="checkbox" checked={reglages.anonyme} onChange={(e) => regler({ anonyme: e.target.checked, modifiable: e.target.checked ? false : reglages.modifiable })} />
              {t("anonyme")}
            </label>
          )}
          <label className={cn("inline-flex items-center gap-2", reglages.anonyme && "opacity-50")}>
            <input type="checkbox" checked={reglages.modifiable} disabled={reglages.anonyme} onChange={(e) => regler({ modifiable: e.target.checked })} />
            {t("modifiable")}
          </label>
          {quiz && (
            <label className="inline-flex items-center gap-2">
              {t("correction")}
              <select value={reglages.correction} onChange={(e) => regler({ correction: e.target.value as Reglages["correction"] })} className="rounded-md border border-border bg-background px-2 py-1 text-sm">
                <option value="aussitot">{t("correction_aussitot")}</option>
                <option value="a_la_fermeture">{t("correction_a_la_fermeture")}</option>
                <option value="jamais">{t("correction_jamais")}</option>
              </select>
            </label>
          )}
          {quiz && <span className="ms-auto self-center text-sm tabular-nums text-muted-foreground">{t("bareme_n", { n: bareme })}</span>}
        </div>
      </section>

      <ol className="space-y-3">
        {questions.map((q, i) => (
          <li key={q.name} data-question={q.name} className="space-y-2 rounded-md border border-border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
              <select value={q.type} onChange={(e) => {
                  const suite = changerDeType(q, e.target.value as TypeDeQuestion, reserve);
                  onChanger({ questions: questions.map((x, j) => (j === i ? suite.question : x)), reserve: suite.reserve });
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
              {/* Les points (0.68.2) : gagnés si la réponse est entièrement juste ; vide, 1. */}
              {quiz && CORRIGEABLES.includes(q.type as TypeDeQuestion) && (
                <label className="inline-flex items-center gap-1.5 text-xs" title={t("points_aide")}>
                  <ChampDePoints valeur={typeof q.points === "number" ? q.points : undefined} onChange={(p) => changer(i, { points: p }, "points")} />
                  {t("points")}
                </label>
              )}
              {!lecture && <span className="ms-auto flex items-center gap-0.5">
                <MenuDesTypes icone={<BetweenHorizontalStart className="h-3.5 w-3.5" />} libelle={t("inserer_avant")} onChoisir={(ty) => ajouter(i, ty)} />
                <MenuDesTypes icone={<BetweenHorizontalEnd className="h-3.5 w-3.5" />} libelle={t("inserer_apres")} onChoisir={(ty) => ajouter(i + 1, ty)} />
                <button type="button" onClick={() => dupliquer(i)} aria-label={t("dupliquer_question")} title={t("dupliquer_question")} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                  <CopyPlus className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => onChanger({ questions: deplacer(questions, i, -1) })} disabled={i === 0} aria-label={t("monter")} title={t("monter")} className="rounded p-1 hover:bg-muted disabled:opacity-30">
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => onChanger({ questions: deplacer(questions, i, 1) })} disabled={i === questions.length - 1} aria-label={t("descendre")} title={t("descendre")} className="rounded p-1 hover:bg-muted disabled:opacity-30">
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => setARetirer(i)} aria-label={t("retirer_question")} title={t("retirer_question")} className="rounded p-1 text-destructive hover:bg-destructive/10">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </span>}
            </div>
            {/* L'énoncé : deux lignes au bureau, quatre au téléphone (Sadik, 18 nov. 2026). */}
            <textarea dir="auto" value={q.title ?? ""} onChange={(e) => changer(i, { title: e.target.value }, "enonce")} rows={mobile ? 4 : 2} placeholder={t("enonce")} className={champ} />
            {BALISAGE.test(q.title ?? "") && <TexteEnLigne texte={q.title ?? ""} as="p" className="max-w-[72ch] text-sm text-muted-foreground" />}

            {AVEC_CHOIX.includes(q.type as TypeDeQuestion) && (
              <Choix q={q} quiz={quiz} mobile={mobile} onChange={(x, cle) => changer(i, x, cle ?? null)} />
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
                        onChange={(e) => changer(i, { correctAnswer: e.target.value === "" ? undefined : q.inputType === "number" ? Number(e.target.value.replace(",", ".")) : e.target.value }, "bonne")}
                        className="w-28 rounded-md border border-border bg-background px-2 py-1 text-sm"
                      />
                    </label>
                    {q.inputType === "number" && (
                      <label className="inline-flex items-center gap-1.5" title={t("tolerance_aide")}>
                        ±
                        <input
                          value={q.tolerance === undefined ? "" : String(q.tolerance)}
                          onChange={(e) => changer(i, { tolerance: e.target.value === "" ? undefined : Number(e.target.value.replace(",", ".")) }, "tolerance")}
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

      {!lecture && <div className="flex flex-wrap gap-1.5">
        {TYPES_ADMIS.map((ty) => (
          <button key={ty} type="button" onClick={() => ajouter(questions.length, ty)} className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs hover:bg-muted">
            <Plus className="h-3 w-3" />
            {t(`type_${ty}`)}
          </button>
        ))}
      </div>}

      <ConfirmDialog
        isOpen={aRetirer !== null}
        onClose={() => setARetirer(null)}
        onConfirm={() => {
          if (aRetirer !== null) onChanger({ questions: retirer(questions, aRetirer) });
          setARetirer(null);
        }}
        title={t("retirer_question")}
        message={t("retirer_question_message", { n: (aRetirer ?? 0) + 1 })}
        confirmText={t("retirer_question")}
        variant="destructive"
      />
    </fieldset>
  );
}

/** Les choix d'une question, et — en mode quiz — la ou les bonnes. */
function Choix({ q, quiz, mobile, onChange }: { q: Question; quiz: boolean; mobile: boolean; onChange: (q: Partial<Question>, cle?: string) => void }) {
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
        <li key={j} className="space-y-1">
          <div className="flex items-center gap-2">
            {quiz && q.type !== "ranking" && (
              <input type={multiple ? "checkbox" : "radio"} checked={bonnes.has(c)} disabled={!c} onChange={() => marquer(c)} title={t("bonne_reponse")} aria-label={t("bonne_reponse")} />
            )}
            {(() => {
              const props = {
                dir: "auto",
                value: c,
                onChange: (e: { target: { value: string } }) => {
                  // Un choix tient sur une ligne : un retour saisi n'en est pas un.
                  const v = e.target.value.replace(/\r?\n/g, " ");
                  const l = [...choix];
                  l[j] = v;
                  // Une bonne réponse suit son choix quand on le corrige.
                  const suit = bonnes.has(c) ? (multiple ? { correctAnswer: [...bonnes].map((x) => (x === c ? v : x)) } : { correctAnswer: v }) : {};
                  onChange({ choices: l, ...suit }, `choix:${j}`);
                },
                placeholder: t("choix_n", { n: j + 1 }),
                className: "min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1 text-sm",
              };
              // Deux lignes au téléphone (Sadik, 18 nov. 2026) ; Entrée n'y ajoute pas de retour.
              return mobile ? (
                <ZoneQuiGrandit {...props} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} className={cn(props.className, "resize-none overflow-hidden")} />
              ) : (
                <input {...props} />
              );
            })()}
            <button type="button" onClick={() => (c ? setARetirer(j) : retirer(j))} disabled={choix.length <= 2} aria-label={t("retirer_choix")} className="rounded p-1 hover:bg-muted disabled:opacity-30">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          {/* L'aperçu sur sa ligne propre, sous le champ, au téléphone comme au bureau. */}
          {BALISAGE.test(c) && <TexteEnLigne texte={c} as="p" className={cn("max-w-[72ch] text-sm text-muted-foreground", quiz && q.type !== "ranking" ? "ps-6" : "ps-1")} />}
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

/**
 * **Les points d'une question** (0.68.2) — un texte à lui, virgule ou point :
 * un champ numérique refuse « 2,5 », et un nombre contrôlé efface la virgule
 * en cours de frappe. Un nombre positif se pose ; vide, la question vaut 1 ;
 * le reste attend, et le champ se signale.
 */
function ChampDePoints({ valeur, onChange }: { valeur: number | undefined; onChange: (p: number | undefined) => void }) {
  const [texte, setTexte] = useState(valeur === undefined ? "" : String(valeur).replace(".", ","));
  // Un autre geste (annuler, changer de type) change la valeur : le texte la suit.
  useEffect(() => {
    setTexte((x) => (Number(x.replace(",", ".")) === valeur || (x === "" && valeur === undefined) ? x : valeur === undefined ? "" : String(valeur).replace(".", ",")));
  }, [valeur]);
  const lu = texte.trim() === "" ? undefined : Number(texte.trim().replace(",", "."));
  const valide = lu === undefined || (Number.isFinite(lu) && lu > 0);
  return (
    <input
      inputMode="decimal"
      value={texte}
      placeholder="1"
      aria-invalid={!valide}
      onChange={(e) => {
        setTexte(e.target.value);
        const n = e.target.value.trim() === "" ? undefined : Number(e.target.value.trim().replace(",", "."));
        if (n === undefined || (Number.isFinite(n) && n > 0)) onChange(n);
      }}
      className={cn("w-14 rounded-md border bg-background px-1.5 py-0.5 text-xs tabular-nums", valide ? "border-border" : "border-destructive")}
    />
  );
}

/**
 * **Une zone qui grandit avec son texte** (0.68.1) — deux lignes au moins,
 * autant qu'il en faut au-delà : un choix long ne se cache plus sous son
 * propre champ, au téléphone.
 */
function ZoneQuiGrandit(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const zone = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = zone.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [props.value]);
  return <textarea ref={zone} rows={2} {...props} />;
}
