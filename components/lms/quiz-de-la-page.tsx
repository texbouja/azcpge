"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { Remplir, SectionsDuQuiz } from "@/components/formulaires/remplir";
import { Essai } from "@/components/formulaires/essai";
import { Resultats } from "@/components/formulaires/gestion";
import type { Reglages } from "@/components/formulaires/editeur-de-formulaire";
import type { Question } from "@/lib/formulaires/questions";
import { cn } from "@/lib/utils";

interface QuizGere {
  titre: string;
  description: string | null;
  prerequis: string | null;
  definition: { elements?: Question[] };
  modifiable: boolean;
  correction: Reglages["correction"];
  ouvreLe: string | null;
  fermeLe: string | null;
}

/**
 * **Le quiz dans la page de sa publication** (chantier 0.68.4). L'élève le
 * remplit : l'accueil, puis une question par écran, puis sa note et sa
 * correction quand elle est due. Qui l'écrit, et la direction quand la
 * publication lui est ouverte, l'essaient et en lisent les résultats ; le
 * quiz se corrige par *Corriger*, comme la publication.
 */
export function QuizDeLaPage({ formulaireId }: { formulaireId: string }) {
  const t = useTranslations("lms");
  const [lu, setLu] = useState<{ gerer: true; formulaire: QuizGere } | { gerer: false } | null>(null);
  const [vue, setVue] = useState<"essai" | "resultats">("resultats");

  useEffect(() => {
    let vivant = true;
    void apiFetch(`/api/formulaires/${formulaireId}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => {
        const c = r.ok ? ((await r.json()) as { gerer?: boolean; formulaire: QuizGere }) : null;
        if (vivant) setLu(c?.gerer ? { gerer: true, formulaire: c.formulaire } : { gerer: false });
      })
      .catch(() => vivant && setLu({ gerer: false }));
    return () => {
      vivant = false;
    };
  }, [formulaireId]);

  if (!lu) return <Loader2 className="mx-auto my-6 h-5 w-5 animate-spin text-muted-foreground" />;
  if (!lu.gerer) return <Remplir id={formulaireId} />;

  const f = lu.formulaire;
  const reglages: Reglages = {
    titre: f.titre,
    description: f.description ?? "",
    prerequis: f.prerequis ?? "",
    anonyme: false,
    modifiable: f.modifiable,
    correction: f.correction,
    ouvreLe: f.ouvreLe ?? "",
    fermeLe: f.fermeLe ?? "",
  };
  return (
    <section className="space-y-3">
      <SectionsDuQuiz description={f.description} prerequis={f.prerequis} />
      <div role="tablist" className="flex gap-4 border-b border-border text-sm">
        {(["resultats", "essai"] as const).map((v) => (
          <button key={v} type="button" role="tab" aria-selected={vue === v} onClick={() => setVue(v)} className={cn("-mb-px border-b-2 px-1 pb-2", vue === v ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {t(v === "essai" ? "quiz_essayer" : "quiz_resultats")}
          </button>
        ))}
      </div>
      {vue === "essai" ? <Essai nature="quiz" questions={f.definition.elements ?? []} reglages={reglages} /> : <Resultats id={formulaireId} />}
    </section>
  );
}
