"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Download, FileUp, Loader2, Pencil, X } from "lucide-react";
import { EditeurDeQuiz } from "@/components/formulaires/editeur-de-quiz";
import { DepuisFichiers } from "@/components/files/depuis-fichiers";
import { FORMAT_DE_QUIZ } from "@/lib/files/formats";
import { OCTETS_MAX } from "@/lib/formulaires/import";
import { GUIDE_D_IMPORT } from "@/lib/formulaires/guide-import";
import { pointsDe } from "@/lib/formulaires/questions";
import { QUIZ_VIDE, quizDuTexte, type QuizEdite, type QuizTrouve } from "@/lib/formulaires/quiz-fichier";
import { cn } from "@/lib/utils";

/** Le barème d'un quiz : la somme des points des questions qui ont une bonne réponse. Pur. */
export function baremeDu(q: QuizEdite): number {
  return q.questions.filter((x) => x.correctAnswer !== undefined && x.correctAnswer !== null && x.correctAnswer !== "").reduce((s, x) => s + pointsDe(x), 0);
}

/**
 * **Le quiz d'une publication**, dans la fenêtre *Publier* (chantier
 * 0.68.4) : le charger depuis un fichier préparé (`.json`, `.zip`), dont on
 * retient un quiz ; l'*Éditer*. Le titre et la description sont ceux de la
 * fenêtre, qui les lui passe et les reprend.
 */
export function QuizDeLaPublication({
  quiz,
  titre,
  description,
  onQuiz,
  chargement = false,
  erreurs = [],
}: {
  quiz: QuizEdite | null;
  titre: string;
  description: string;
  onQuiz: (q: QuizEdite) => void;
  /** Le fichier d'un quiz publié se lit encore. */
  chargement?: boolean;
  erreurs?: string[];
}) {
  const t = useTranslations("lms");
  const entree = useRef<HTMLInputElement>(null);
  const [lecture, setLecture] = useState(false);
  const [trouves, setTrouves] = useState<QuizTrouve[]>([]);
  const [edition, setEdition] = useState(false);

  const charger = async (f: File | undefined) => {
    if (!f) return;
    setLecture(true);
    try {
      let lus: QuizTrouve[] = [];
      if (f.size > OCTETS_MAX) lus = [{ source: f.name, titre: f.name, lecture: { ok: false, erreurs: [t("quiz_trop_gros")] } }];
      else if (/\.zip$/i.test(f.name)) {
        const { unzipSync, strFromU8 } = await import("fflate");
        try {
          const entrees = unzipSync(new Uint8Array(await f.arrayBuffer()), { filter: (e) => /\.json$/i.test(e.name) && !e.name.startsWith("__MACOSX/") });
          lus = Object.keys(entrees).sort().flatMap((nom) => quizDuTexte(nom, strFromU8(entrees[nom])));
          if (!lus.length) lus = [{ source: f.name, titre: f.name, lecture: { ok: false, erreurs: [t("quiz_archive_vide")] } }];
        } catch {
          lus = [{ source: f.name, titre: f.name, lecture: { ok: false, erreurs: [t("quiz_archive_illisible")] } }];
        }
      } else lus = quizDuTexte(f.name, await f.text());
      // Un seul quiz, lisible : il est retenu ; sinon, on choisit.
      if (lus.length === 1 && lus[0].lecture.ok) {
        onQuiz(lus[0].lecture.quiz);
        setTrouves([]);
      } else setTrouves(lus);
    } finally {
      setLecture(false);
    }
  };

  const telechargerLeGuide = () => {
    const url = URL.createObjectURL(new Blob([GUIDE_D_IMPORT], { type: "text/markdown;charset=utf-8" }));
    Object.assign(document.createElement("a"), { href: url, download: "guide-import-formulaires.md" }).click();
    URL.revokeObjectURL(url);
  };

  const petit = "inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-50";
  const actuel = quiz ?? QUIZ_VIDE;
  return (
    <div className="space-y-2">
      <span className="block text-xs text-muted-foreground">{t("champ_quiz")}</span>
      <div className={cn("space-y-2 rounded-md border px-3 py-2", erreurs.length ? "border-red-500" : "border-border")}>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => entree.current?.click()} disabled={lecture || chargement} className={petit}>
            {lecture ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
            {t("quiz_charger")}
          </button>
          {/* Un quiz rangé dans Files : son Contenu, ou ce qu'on lui partage (0.68.4). */}
          <DepuisFichiers formats={[FORMAT_DE_QUIZ]} onFichier={(f) => void charger(f)} disabled={lecture || chargement} className={petit} />
          <button type="button" onClick={() => setEdition(true)} disabled={chargement} className={petit}>
            {chargement ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
            {t("quiz_editer")}
          </button>
          <button type="button" onClick={telechargerLeGuide} title={t("quiz_guide_aide")} className="ms-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground">
            <Download className="h-3.5 w-3.5" />
            {t("quiz_guide")}
          </button>
          <input ref={entree} type="file" accept=".json,.zip,application/json,application/zip" className="sr-only" onChange={(e) => { void charger(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        {quiz && <p className="text-sm tabular-nums text-muted-foreground">{t("quiz_resume", { n: quiz.questions.length, bareme: baremeDu(quiz) })}</p>}
        {trouves.length > 0 && (
          <ul className="divide-y divide-border rounded-md border border-border">
            {trouves.map((x, i) => (
              <li key={i} className="px-2 py-1.5 text-sm">
                {x.lecture.ok ? (
                  <button type="button" onClick={() => { if (x.lecture.ok) onQuiz(x.lecture.quiz); setTrouves([]); }} className="flex w-full items-center gap-2 text-start hover:text-primary">
                    <Check className="h-4 w-4 flex-none text-emerald-600" />
                    <span className="min-w-0 flex-1 truncate font-medium">{x.titre}</span>
                    <span className="flex-none text-xs text-muted-foreground">{t("quiz_n_questions", { n: x.lecture.quiz.questions.length })}</span>
                  </button>
                ) : (
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <X className="h-4 w-4 flex-none text-destructive" />
                      <span className="min-w-0 flex-1 truncate">{x.titre}</span>
                    </div>
                    <ul className="ms-6 font-mono text-xs text-destructive">
                      {x.lecture.erreurs.slice(0, 8).map((e, j) => <li key={j} className="break-words">{e}</li>)}
                    </ul>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {erreurs.length > 0 && (
          <ul role="alert" className="font-mono text-xs text-red-500">
            {erreurs.slice(0, 8).map((e, i) => <li key={i} className="break-words">{e}</li>)}
          </ul>
        )}
      </div>
      {edition && (
        <EditeurDeQuiz
          initial={{ ...actuel, reglages: { ...actuel.reglages, titre, description } }}
          onTerminer={(q) => {
            onQuiz(q);
            setEdition(false);
          }}
        />
      )}
    </div>
  );
}
