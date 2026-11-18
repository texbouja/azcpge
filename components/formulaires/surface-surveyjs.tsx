"use client";

/**
 * **La surface SurveyJS** (chantier 0.68) — chargée à la demande (459 Ko
 * compressés : on ne les paie qu'à l'ouverture d'un formulaire). Le thème
 * *plain*, sans panneaux, clair ou sombre comme la page ; notre couleur et
 * notre police ; les énoncés par notre markdown et KaTeX.
 */
import { useEffect, useMemo, useRef } from "react";
import { ItemValue, Model } from "survey-core";
import { Survey } from "survey-react-ui";
import "survey-core/survey-core.fontless.min.css";
import "survey-core/i18n/french";
import "survey-core/i18n/arabic";
import PlainLight from "survey-core/themes/plain-light-panelless";
import PlainDark from "survey-core/themes/plain-dark-panelless";
import { rendreLeTexte } from "@/lib/formulaires/rendu";
import { SEPARATEUR_DE_SURVEYJS, type Definition } from "@/lib/formulaires/questions";

// Un choix se garde entier, barres comprises (un module, une norme).
ItemValue.Separator = SEPARATEUR_DE_SURVEYJS;

export interface SurfaceProps {
  definition: Definition;
  donnees?: Record<string, unknown> | null;
  /** Lecture seule : déjà répondu, sans reprise, ou fermé. */
  lecture: boolean;
  langue: string;
  macros: Readonly<Record<string, string>>;
  libelleEnvoyer: string;
  onEnvoyer: (donnees: Record<string, unknown>) => Promise<boolean>;
}

export default function SurfaceSurveyJS({ definition, donnees, lecture, langue, macros, libelleEnvoyer, onEnvoyer }: SurfaceProps) {
  /**
   * **Une copie en cours ne se recrée jamais** (0.68.1). Le modèle ne se
   * reconstruit que si le *contenu* de la définition change, pas son
   * identité : un re-rendu d'en haut (le renouvellement du jeton, toutes les
   * 14 minutes) effaçait la copie de l'essai. S'il se reconstruit, il reprend
   * les réponses déjà données. Les macros du préambule se lisent par une
   * référence : leur arrivée re-rend les textes, sans toucher au modèle.
   */
  const contenu = useMemo(() => JSON.stringify(definition), [definition]);
  const macrosLues = useRef(macros);
  const precedent = useRef<Model | null>(null);
  const modele = useMemo(() => {
    const m = new Model({ ...(JSON.parse(contenu) as Definition), showCompletedPage: false, completeText: libelleEnvoyer, showQuestionNumbers: "on", questionErrorLocation: "bottom" });
    m.locale = langue === "ar" ? "ar" : langue === "en" ? "en" : "fr";
    m.onTextMarkdown.add((_, o) => {
      o.html = rendreLeTexte(o.text, macrosLues.current);
    });
    const enCours = precedent.current && !lecture ? (precedent.current.data as Record<string, unknown>) : null;
    const reprises = enCours && Object.keys(enCours).length ? enCours : donnees;
    if (reprises) m.data = reprises;
    if (lecture) m.mode = "display";
    return m;
    // `donnees` ne sert qu'à la naissance du modèle : la copie en cours fait foi ensuite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contenu, lecture, langue, libelleEnvoyer]);
  useEffect(() => {
    precedent.current = modele;
  }, [modele]);
  useEffect(() => {
    if (macrosLues.current === macros) return;
    macrosLues.current = macros;
    modele.locStrsChanged();
  }, [macros, modele]);

  useEffect(() => {
    const sombre = document.documentElement.classList.contains("dark");
    const theme = sombre ? PlainDark : PlainLight;
    modele.applyTheme({
      ...theme,
      cssVariables: {
        ...theme.cssVariables,
        "--sjs2-color-bg-brand-primary": "var(--color-primary)",
        "--sjs2-color-project-brand-600": "var(--color-primary)",
        "--font-family": "inherit",
      },
    } as never);
  }, [modele]);

  useEffect(() => {
    const envoi = modele.onCompleting.add((sender, options) => {
      // L'envoi décide : refusé, le formulaire reste ouvert.
      options.allow = false;
      void onEnvoyer(sender.data as Record<string, unknown>).then((ok) => {
        if (ok) sender.mode = "display";
      });
    });
    return () => modele.onCompleting.remove(envoi as never);
  }, [modele, onEnvoyer]);

  return <Survey model={modele} />;
}
