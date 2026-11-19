"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, FileDown, Loader2, Plus, Redo2, Undo2 } from "lucide-react";
import { EditeurDeFormulaire, type EtatEdite } from "@/components/formulaires/editeur-de-formulaire";
import { Essai } from "@/components/formulaires/essai";
import { MenuDesTypes } from "@/components/formulaires/menu-des-types";
import { annuler, historiqueNeuf, poser, questionNeuve, retablir } from "@/lib/formulaires/edition";
import { texteDuQuiz, type QuizEdite } from "@/lib/formulaires/quiz-fichier";
import { nomDuFichierExporte } from "@/lib/formulaires/import";
import { cn } from "@/lib/utils";

const champDeSaisie = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

/**
 * **L'éditeur d'un quiz, ouvert depuis la fenêtre *Publier*** (chantier
 * 0.68.4) — en plein écran, au-dessus d'elle. Il tient l'état du quiz que
 * la fenêtre lui confie, avec son historique ; *Terminer* le lui rend.
 * Rien ne s'écrit ici : la fenêtre enregistre le fichier en publiant.
 */
export function EditeurDeQuiz({
  initial,
  onTerminer,
  enregistrer,
  lecture = false,
}: {
  initial: QuizEdite;
  onTerminer: (q: QuizEdite) => void;
  /**
   * **Ouvert sur un fichier** (0.68.4, depuis Files) : *Terminer* l'enregistre
   * d'abord ; ses erreurs (la règle de l'import, un quiz publié qui la suit)
   * gardent l'éditeur ouvert.
   */
  enregistrer?: (q: QuizEdite) => Promise<string[]>;
  lecture?: boolean;
}) {
  const t = useTranslations("formulaires");
  const [vue, setVue] = useState<"edition" | "essai">("edition");
  const [h, setH] = useState(() => historiqueNeuf<EtatEdite>({ ...initial, reserve: {} }));
  const { questions, reglages, reserve } = h.present;
  const [focaliser, setFocaliser] = useState<string | null>(null);

  const changer = useCallback((partiel: Partial<EtatEdite>, cle: string | null = null) => setH((x) => poser(x, { ...x.present, ...partiel }, cle, Date.now())), []);
  const [erreurs, setErreurs] = useState<string[]>([]);
  const [enCours, setEnCours] = useState(false);
  const terminer = useCallback(async () => {
    const q = { questions: h.present.questions, reglages: h.present.reglages };
    if (enregistrer && !lecture) {
      setEnCours(true);
      const fautes = await enregistrer(q).finally(() => setEnCours(false));
      setErreurs(fautes);
      if (fautes.length) return;
    }
    onTerminer(q);
  }, [h.present, onTerminer, enregistrer, lecture]);

  // Au-dessus de la fenêtre : la page dessous ne défile plus ; Échap termine ; Ctrl+Z, Ctrl+Y hors d'un champ.
  const gestes = useRef({ terminer, annuler: () => setH((x) => annuler(x)), retablir: () => setH((x) => retablir(x)) });
  gestes.current.terminer = terminer;
  useEffect(() => {
    const avant = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") return void gestes.current.terminer();
      if (lecture || !(e.ctrlKey || e.metaKey) || e.altKey || champDeSaisie(e.target)) return;
      const k = e.key.toLowerCase();
      if (k !== "z" && k !== "y") return;
      e.preventDefault();
      if (k === "y" || e.shiftKey) gestes.current.retablir();
      else gestes.current.annuler();
    };
    window.addEventListener("keydown", touche);
    return () => {
      document.documentElement.style.overflow = avant;
      window.removeEventListener("keydown", touche);
    };
  }, [lecture]);

  const exporter = () => {
    const url = URL.createObjectURL(new Blob([texteDuQuiz({ questions, reglages })], { type: "application/json;charset=utf-8" }));
    Object.assign(document.createElement("a"), { href: url, download: nomDuFichierExporte(reglages.titre, "quiz") }).click();
    URL.revokeObjectURL(url);
  };

  const icone = "rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <div role="dialog" aria-modal="true" aria-label={t("editer_le_quiz")} className="fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-background">
      <div className="mx-auto max-w-4xl space-y-4 px-4 pb-8">
        <div className="sticky top-0 z-20 -mx-4 border-b border-border bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80">
          <div className="flex flex-col-reverse gap-y-1 pt-1.5 sm:flex-row sm:items-end sm:gap-x-2">
            <div role="tablist" className="flex gap-4 text-sm">
              {(["edition", "essai"] as const).map((v) => (
                <button key={v} type="button" role="tab" aria-selected={vue === v} onClick={() => setVue(v)} className={cn("-mb-px border-b-2 px-1 pb-2", vue === v ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}>
                  {t(`vue_${v}`)}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 self-end pb-1.5 sm:ms-auto">
              {!lecture && (
                <>
                  <span className="me-1 text-xs text-muted-foreground">{t("questions_n", { n: questions.length })}</span>
                  <button type="button" onClick={() => setH((x) => annuler(x))} disabled={!h.passe.length} title={t("annuler_raccourci")} aria-label={t("annuler")} className={icone}>
                    <Undo2 className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => setH((x) => retablir(x))} disabled={!h.futur.length} title={t("retablir_raccourci")} aria-label={t("retablir")} className={icone}>
                    <Redo2 className="h-4 w-4" />
                  </button>
                  {vue === "edition" && (
                    <MenuDesTypes icone={<Plus className="h-4 w-4" />} libelle={t("ajouter_question")} onChoisir={(ty) => { const q = questionNeuve(ty, questions); changer({ questions: [...questions, q] }); setFocaliser(q.name); }} />
                  )}
                </>
              )}
              <button type="button" onClick={exporter} title={t("exporter_format")} aria-label={t("exporter_format")} className={icone}>
                <FileDown className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => void terminer()} disabled={enCours} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-1 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
                {enCours ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                {t(enregistrer && !lecture ? "enregistrer" : "terminer")}
              </button>
            </div>
          </div>
        </div>
        {erreurs.length > 0 && (
          <ul role="alert" className="space-y-0.5 font-mono text-xs text-destructive">
            {erreurs.slice(0, 12).map((e, i) => <li key={i} className="break-words">{e}</li>)}
          </ul>
        )}
        {vue === "essai" ? (
          <Essai nature="quiz" questions={questions} reglages={reglages} />
        ) : (
          <EditeurDeFormulaire quiz questions={questions} reglages={reglages} reserve={reserve} onChanger={changer} focaliser={focaliser} onFocaliser={setFocaliser} lecture={lecture} />
        )}
      </div>
    </div>
  );
}
