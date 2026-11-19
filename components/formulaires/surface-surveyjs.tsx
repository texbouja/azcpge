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
import "@/components/formulaires/surface.css";
import "survey-core/i18n/french";
import "survey-core/i18n/arabic";
import PlainLight from "survey-core/themes/plain-light-panelless";
import PlainDark from "survey-core/themes/plain-dark-panelless";
import { rendreLeTexte } from "@/lib/formulaires/rendu";
import { SEPARATEUR_DE_SURVEYJS, questionsDe, type Definition } from "@/lib/formulaires/questions";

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
  /**
   * **Une question par écran** (les quiz, 0.68.1) : un pager numéroté en tête,
   * *Précédent* et *Suivant* au pied, toute la copie vérifiée à l'envoi. Les
   * formulaires du Mur gardent la page unique.
   */
  parQuestion?: boolean;
}

/**
 * La présentation d'une question par écran : une page par question, pour
 * l'affichage seulement — la définition gardée et corrigée reste la même
 * (mêmes noms, mêmes réponses). Pur.
 */
export function enPagesDUneQuestion(d: Definition): Definition {
  const { elements: _e, pages: _p, ...reste } = d;
  return { ...reste, pages: questionsDe(d).map((q) => ({ name: `page-${q.name}`, elements: [q] })) };
}

/** Les réglages SurveyJS d'une question par écran — ses propres moyens : pages, barre numérotée, vérification à l'envoi. */
export const REGLAGES_PAR_QUESTION = {
  showProgressBar: true,
  progressBarLocation: "top",
  progressBarType: "pages",
  progressBarShowPageNumbers: true,
  checkErrorsMode: "onComplete",
} as const;

export default function SurfaceSurveyJS({ definition, donnees, lecture, langue, macros, libelleEnvoyer, onEnvoyer, parQuestion = false }: SurfaceProps) {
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
    const lue = JSON.parse(contenu) as Definition;
    // Une copie rendue se relit d'un coup d'œil : la page unique, même pour un quiz.
    const pagine = parQuestion && !lecture;
    // Un quiz numérote sans point : le numéro vit dans sa pastille.
    const m = new Model({ ...(pagine ? enPagesDUneQuestion(lue) : lue), ...(pagine ? REGLAGES_PAR_QUESTION : {}), ...(parQuestion ? { questionStartIndex: "1" } : {}), showCompletedPage: false, completeText: libelleEnvoyer, showQuestionNumbers: "on", questionErrorLocation: "bottom" });
    m.locale = langue === "ar" ? "ar" : langue === "en" ? "en" : "fr";
    m.onTextMarkdown.add((_, o) => {
      o.html = rendreLeTexte(o.text, macrosLues.current);
    });
    const enCours = precedent.current && !lecture ? (precedent.current.data as Record<string, unknown>) : null;
    const reprises = enCours && Object.keys(enCours).length ? enCours : donnees;
    if (reprises) m.data = reprises;
    // La question où l'on en était, si le modèle se recrée en cours de copie.
    if (pagine && enCours && precedent.current) m.currentPageNo = Math.min(precedent.current.currentPageNo, m.pageCount - 1);
    if (lecture) m.mode = "display";
    return m;
    // `donnees` ne sert qu'à la naissance du modèle : la copie en cours fait foi ensuite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contenu, lecture, langue, libelleEnvoyer, parQuestion]);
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

  const cadre = useRef<HTMLDivElement>(null);
  const pagine = parQuestion && !lecture;
  useCadreDuQuiz(cadre, modele, pagine);

  return (
    <div ref={cadre} className={`az-surface${parQuestion ? " az-quiz" : ""}${pagine ? " az-quiz--pagine" : ""}`}>
      <Survey model={modele} />
    </div>
  );
}

/** L'ancêtre qui défile (le `<main>` d'un module), sinon la fenêtre. */
function ancetreQuiDefile(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p;
  }
  return null;
}

/**
 * **La copie occupe l'écran** (Sadik, 19 nov. 2026) : lancée, elle prend la
 * hauteur visible de ce qui défile — le rail en tête, *Précédent* et
 * *Suivant* toujours au même endroit, la question défilant entre eux. Le
 * rail suit la question en cours.
 */
function useCadreDuQuiz(cadre: React.RefObject<HTMLDivElement | null>, modele: Model, actif: boolean) {
  useEffect(() => {
    const el = cadre.current;
    if (!actif || !el) return;
    const defile = ancetreQuiDefile(el);
    const mesurer = () => {
      // Une barre collante en tête de ce qui défile (l'éditeur de quiz) couvrirait le rail.
      const collees = defile ? [...defile.querySelectorAll<HTMLElement>(":scope > *, :scope > * > *")].filter((x) => !x.contains(el) && getComputedStyle(x).position === "sticky") : [];
      const tete = collees.reduce((s, x) => s + x.offsetHeight, 0);
      const h = defile ? defile.clientHeight : window.innerHeight;
      el.style.scrollMarginTop = `${tete + 8}px`;
      el.style.setProperty("--az-quiz-hauteur", `${Math.max(320, h - tete - 16)}px`);
    };
    mesurer();
    el.scrollIntoView?.({ block: "start" });
    const vue = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(mesurer);
    if (defile) vue?.observe(defile);
    window.addEventListener("resize", mesurer);
    return () => {
      vue?.disconnect();
      window.removeEventListener("resize", mesurer);
    };
  }, [cadre, actif]);

  useEffect(() => {
    const el = cadre.current;
    if (!actif || !el) return;
    const suivre = (doux: boolean) => {
      const rail = el.querySelector<HTMLElement>(".sd-progress-buttons__list-container");
      const pastille = el.querySelector<HTMLElement>(`.sd-progress-buttons__button[data-page-index="${modele.currentPageNo}"]`)?.closest("li");
      if (!rail || !pastille) return;
      rail.scrollTo?.({ left: pastille.offsetLeft - (rail.clientWidth - pastille.offsetWidth) / 2, behavior: doux ? "smooth" : "auto" });
      // La question nouvelle se lit depuis son début.
      el.querySelector(".sd-body__page")?.scrollTo?.({ top: 0 });
    };
    const premier = requestAnimationFrame(() => suivre(false));
    const changement = () => requestAnimationFrame(() => suivre(true));
    modele.onCurrentPageChanged.add(changement);
    return () => {
      cancelAnimationFrame(premier);
      modele.onCurrentPageChanged.remove(changement);
    };
  }, [cadre, modele, actif]);
}
