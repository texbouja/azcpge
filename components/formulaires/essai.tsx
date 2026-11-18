"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { RotateCcw } from "lucide-react";
import { Copie } from "@/components/formulaires/remplir";
import type { Definition, Question } from "@/lib/formulaires/questions";
import type { FormulaireDuRepondant } from "@/lib/formulaires/en-base";
import type { Reglages } from "@/components/formulaires/editeur-de-formulaire";

/**
 * **Essayer un formulaire** (Sadik, 18 nov. 2026 : « le voir et l'effectuer
 * comme le ferait un élève ») — l'écran de l'élève, sur l'état en cours de
 * l'éditeur, enregistré ou non : l'accueil d'un quiz, les questions, puis la
 * correction, aussitôt, quel que soit le moment réglé pour les élèves.
 *
 * Rien ne part au serveur : la copie ne se garde pas, ne compte pas dans les
 * résultats, et la correction se fait ici, par la même fonction qu'au
 * serveur (`corriger`, chargée avec SurveyJS).
 */
export function Essai({ nature, questions, reglages }: { nature: "sondage" | "quiz"; questions: Question[]; reglages: Reglages }) {
  const [tour, setTour] = useState(0);
  return <Tour key={tour} nature={nature} questions={questions} reglages={reglages} onRecommencer={() => setTour((n) => n + 1)} />;
}

function Tour({ nature, questions, reglages, onRecommencer }: { nature: "sondage" | "quiz"; questions: Question[]; reglages: Reglages; onRecommencer: () => void }) {
  const t = useTranslations("formulaires");
  const definition: Definition = useMemo(() => ({ elements: questions }), [questions]);
  const [reponse, setReponse] = useState<FormulaireDuRepondant["reponse"]>(null);
  // Stable d'un rendu à l'autre : une définition neuve à chaque rendu effaçait la copie (0.68.1).
  const pourLEleve: Definition = useMemo(() => JSON.parse(JSON.stringify(definition), (cle, v) => (cle === "correctAnswer" || cle === "tolerance" ? undefined : v)), [definition]);

  const f: FormulaireDuRepondant = {
    id: "essai",
    nature,
    titre: reglages.titre.trim() || "—",
    description: reglages.description.trim() || null,
    prerequis: reglages.prerequis.trim() || null,
    etat: "ouvert",
    ouvreLe: null,
    fermeLe: null,
    anonyme: false,
    modifiable: false,
    // Comme l'élève : sans les bonnes réponses tant qu'il n'a pas rendu sa copie.
    definition: reponse ? definition : pourLEleve,
    aRepondu: !!reponse,
    reponse,
  };

  const envoyer = async (donnees: Record<string, unknown>) => {
    if (nature !== "quiz") {
      setReponse({ donnees, note: null, bonnes: null, total: null });
      return true;
    }
    const { corriger } = await import("@/lib/formulaires/definition");
    const c = corriger(definition, donnees);
    setReponse({ donnees, note: c.note, bonnes: c.bonnes, total: c.total, points: c.points, bareme: c.bareme, parQuestion: c.parQuestion });
    return true;
  };

  return (
    <Copie
      f={f}
      onEnvoyer={envoyer}
      avant={
        <button type="button" onClick={onRecommencer} title={t("recommencer_aide")} className="ms-auto inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-xs hover:bg-muted">
          <RotateCcw className="h-3.5 w-3.5" />
          {t("recommencer")}
        </button>
      }
    />
  );
}
