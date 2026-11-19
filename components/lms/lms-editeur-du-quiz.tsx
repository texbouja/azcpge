"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useDepuisLaListe } from "@/components/taches/depuis-la-liste";
import { EditeurDeQuiz } from "@/components/formulaires/editeur-de-quiz";
import { erreursDuQuiz, quizDuTexte, texteDuQuiz, type QuizEdite } from "@/lib/formulaires/quiz-fichier";

/**
 * **L'éditeur d'un fichier quiz** (chantier 0.68.4, lot 6) — un `.quiz.json`
 * ouvert depuis Files, comme un `.md` s'ouvre dans l'éditeur Markdown.
 * *Enregistrer* écrit le fichier ; un quiz publié qui le porte le suit. Un
 * fichier partagé s'ouvre en lecture : seul son propriétaire l'écrit.
 */
const INTROUVABLE = "\u0000introuvable";

export function LmsEditeurDuQuiz({ titre }: { titre: string }) {
  const t = useTranslations("lms");
  const router = useRouter();
  const doc = useDepuisLaListe().parametre("doc");
  const [lu, setLu] = useState<{ quiz: QuizEdite; ecriture: boolean } | { erreurs: string[] } | null>(null);

  useEffect(() => {
    if (!doc) return;
    let vivant = true;
    void apiFetch(`/api/lms/contenu/quiz/${encodeURIComponent(doc)}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => {
        if (!r.ok) return vivant && setLu({ erreurs: [INTROUVABLE] });
        const { texte, ecriture } = (await r.json()) as { texte: string; ecriture: boolean };
        const [trouve] = quizDuTexte("quiz", texte);
        if (!vivant) return;
        // Un fichier que la règle de l'import refuse dit ses erreurs : il se corrige à la main, ou se recharge.
        if (!trouve) setLu({ erreurs: [INTROUVABLE] });
        else if (trouve.lecture.ok) setLu({ quiz: trouve.lecture.quiz, ecriture });
        else setLu({ erreurs: trouve.lecture.erreurs });
      })
      .catch(() => vivant && setLu({ erreurs: [INTROUVABLE] }));
    return () => {
      vivant = false;
    };
  }, [doc]);

  const enregistrer = async (q: QuizEdite): Promise<string[]> => {
    const fautes = erreursDuQuiz(q);
    if (fautes.length) return fautes;
    const r = await apiFetch(`/api/lms/contenu/quiz/${encodeURIComponent(doc ?? "")}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ texte: texteDuQuiz(q) }),
    }).catch(() => null);
    if (r?.ok) return [];
    const c = (await r?.json().catch(() => ({}))) as { erreurs?: string[] } | undefined;
    return c?.erreurs?.length ? c.erreurs : [t("erreur_quiz_non_ecrit")];
  };

  if (!doc) return <p className="p-4 text-sm text-muted-foreground">{t("quiz_introuvable")}</p>;
  if (!lu) return <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />;
  if ("erreurs" in lu)
    return (
      <div className="mx-auto max-w-3xl space-y-2 px-4 py-4">
        <h2 className="text-lg font-semibold">{titre}</h2>
        <ul role="alert" className="space-y-0.5 font-mono text-xs text-destructive">
          {lu.erreurs.map((e, i) => <li key={i} className="break-words">{e === INTROUVABLE ? t("quiz_introuvable") : e}</li>)}
        </ul>
      </div>
    );
  return <EditeurDeQuiz initial={lu.quiz} lecture={!lu.ecriture} enregistrer={lu.ecriture ? enregistrer : undefined} onTerminer={() => router.back()} />;
}
