import type { Exigence, TourStep } from "./tour-steps";

/**
 * **La visite du LMS** (chantier 0.31), selon les droits de l'écran `lms` :
 * lire (l'élève), publier (le professeur), tout voir (la direction),
 * administrer. La barre est un tiroir au téléphone : ses étapes sont de
 * poste.
 */
const LIRE: Exigence = { ecran: "lms", action: "consulter" };
const PUBLIER: Exigence = { ecran: "lms", action: "publier", acces: "ecriture" };
const TOUT: Exigence = { ecran: "lms", action: "consulter_tout" };
const ADMINISTRER: Exigence = { ecran: "lms", action: "administrer", acces: "ecriture" };

const etape = (id: string, cle: string, s: Omit<TourStep, "id" | "titleKey" | "descriptionKey">): TourStep => ({
  id,
  titleKey: `tour.lms_${cle}_title`,
  descriptionKey: `tour.lms_${cle}_desc`,
  ...s,
});

export function etapesLms(): TourStep[] {
  return [
    etape("lms-rail", "rail", { target: '[data-tour="nav-lms"]', placement: "right", surface: "poste", exige: [LIRE] }),
    etape("lms-rail-tel", "rail", { target: '[data-tour="nav-lms"]', placement: "top", surface: "telephone", exige: [LIRE] }),
    etape("lms-barre-eleve", "barre_eleve", { target: '[data-tour="lms-barre"]', placement: "right", surface: "poste", page: "/lms", exige: [LIRE], sauf: [PUBLIER, TOUT] }),
    etape("lms-barre-prof", "barre_prof", { target: '[data-tour="lms-barre"]', placement: "right", surface: "poste", page: "/lms", exige: [PUBLIER] }),
    etape("lms-barre-direction", "barre_direction", { target: '[data-tour="lms-barre"]', placement: "right", surface: "poste", page: "/lms", exige: [TOUT], sauf: [PUBLIER] }),
    etape("lms-fil", "fil", { target: '[data-tour="lms-contenu"]', placement: "top", page: "/lms", exige: [LIRE] }),
    etape("lms-publier", "publier", { target: '[data-tour="lms-publier"]', placement: "bottom", page: "/lms", exige: [PUBLIER] }),
    etape("lms-activites", "activites", { target: '[data-tour="lms-section-activites"]', placement: "right", surface: "poste", page: "/lms", exige: [PUBLIER, TOUT] }),
    etape("lms-administration", "administration", { target: '[data-tour="lms-section-autres"]', placement: "right", surface: "poste", page: "/lms", exige: [ADMINISTRER] }),
  ];
}
