import { etapesSis } from "./etapes-sis";
import { etapesLms } from "./etapes-lms";
import type { EcransAutorises } from "@/stores/sis-store";

/**
 * **Ce qu'une étape exige** (chantier 0.31) : un écran et une action du RBAC,
 * comme la barre du SIS. Une liste vaut « l'un d'eux » — le rail du SIS
 * s'ouvre dès qu'un écran l'est. `ecriture` exige l'écriture, pas la lecture.
 */
export interface Exigence {
  ecran: string;
  action: string;
  acces?: "lecture" | "ecriture";
}

export interface TourStep {
  id: string;
  target: string;
  titleKey: string;
  descriptionKey: string;
  placement: "top" | "bottom" | "left" | "right";
  interactive?: boolean;
  spotlight?: "rect" | "circle";
  page?: string;
  demoOnly?: boolean;
  beforeAction?: () => void;
  /** Ce que la personne doit pouvoir ouvrir pour que l'étape existe (0.31). `*` : une action quelconque. */
  exige?: Exigence[];
  /** Ce qui l'écarte : l'appel remplace, pour qui le tient, la simple consultation des absences. */
  sauf?: Exigence[];
  /** Faux : l'étape n'a rien à montrer ici, elle passe aussitôt (sans l'attente de cinq secondes). */
  disponible?: () => boolean;
  /** Montrée sur la page courante : ni retour au courrier, ni navigation (0.31). */
  partout?: boolean;
  /** Sur poste seulement (une barre latérale), ou au téléphone seulement. */
  surface?: "poste" | "telephone";
}

/** L'étape est-elle permise par ces droits, sur cette surface ? */
export function etapePermise(step: TourStep, ecrans: EcransAutorises | null, telephone: boolean): boolean {
  if (step.surface === "poste" && telephone) return false;
  if (step.surface === "telephone" && !telephone) return false;
  if (!step.exige) return true;
  if (!ecrans) return false;
  const tient = (e: Exigence) => {
    const actions = ecrans[e.ecran];
    if (!actions) return false;
    if (e.action === "*") return Object.keys(actions).length > 0;
    return e.acces === "ecriture" ? actions[e.action] === "ecriture" : !!actions[e.action];
  };
  return step.exige.some(tient) && !(step.sauf ?? []).some(tient);
}

export const BASE_TOUR_STEPS: TourStep[] = [
  {
    id: "sidebar",
    surface: "poste",
    target: '[data-tour="sidebar"]',
    titleKey: "tour.sidebar_title",
    descriptionKey: "tour.sidebar_desc",
    placement: "right",
  },
  {
    id: "compose",
    target: '[data-tour="compose-button"]',
    titleKey: "tour.compose_title",
    descriptionKey: "tour.compose_desc",
    placement: "right",
    interactive: true,
  },
  {
    id: "search",
    target: '[data-tour="search-input"]',
    titleKey: "tour.search_title",
    descriptionKey: "tour.search_desc",
    placement: "bottom",
    interactive: true,
  },
  {
    id: "email-list",
    target: '[data-tour="email-list"]',
    titleKey: "tour.email_list_title",
    descriptionKey: "tour.email_list_desc",
    placement: "right",
  },
  {
    id: "email-viewer",
    // Une boîte vide n'a rien à ouvrir (0.31).
    disponible: () => !!document.querySelector('[data-tour="email-list"] .cursor-pointer'),
    target: '[data-tour="email-viewer"]',
    titleKey: "tour.email_viewer_title",
    descriptionKey: "tour.email_viewer_desc",
    placement: "left",
    beforeAction: () => {
      // Click the "Welcome to Bulwark Mail!" email (or the first email) to open the viewer
      const emailList = document.querySelector('[data-tour="email-list"]');
      if (!emailList) return;
      // Try to find the welcome email by subject text
      const items = emailList.querySelectorAll('.cursor-pointer');
      let target: HTMLElement | null = null;
      for (const item of items) {
        if (item.textContent?.includes("Welcome to Bulwark Mail")) {
          target = item as HTMLElement;
          break;
        }
      }
      // Fallback to first email if welcome email not found
      if (!target) target = emailList.querySelector('.cursor-pointer') as HTMLElement | null;
      if (target) target.click();
    },
  },
  {
    id: "keywords",
    surface: "poste",
    target: '[data-tour="keyword-tags"]',
    titleKey: "tour.keywords_title",
    descriptionKey: "tour.keywords_desc",
    placement: "right",
  },
  {
    id: "nav-calendar",
    target: '[data-tour="nav-calendar"]',
    titleKey: "tour.calendar_title",
    descriptionKey: "tour.calendar_desc",
    placement: "right",
  },
  {
    id: "nav-contacts",
    target: '[data-tour="nav-contacts"]',
    titleKey: "tour.contacts_title",
    descriptionKey: "tour.contacts_desc",
    placement: "right",
  },
  {
    id: "nav-settings",
    // Les réglages vivent dans le menu du compte (0.31) : le rail n'en porte plus.
    target: '[data-tour="nav-compte"]',
    titleKey: "tour.settings_title",
    descriptionKey: "tour.settings_desc",
    placement: "right",
  },
  {
    id: "shortcuts",
    partout: true,
    surface: "poste",
    target: '[data-tour="nav-shortcuts"]',
    titleKey: "tour.shortcuts_title",
    descriptionKey: "tour.shortcuts_desc",
    placement: "right",
    interactive: true,
  },
];

export const DEMO_TOUR_STEPS: TourStep[] = [
  {
    id: "compose-open",
    target: '[data-tour="composer"]',
    titleKey: "tour.compose_open_title",
    descriptionKey: "tour.compose_open_desc",
    placement: "left",
    demoOnly: true,
    beforeAction: () => {
      // Click the compose button to open the composer
      const btn = document.querySelector('[data-tour="compose-button"]') as HTMLElement | null;
      if (btn) btn.click();
    },
  },
  {
    id: "calendar-view",
    target: '[data-tour="calendar-view"]',
    titleKey: "tour.calendar_view_title",
    descriptionKey: "tour.calendar_view_desc",
    placement: "bottom",
    page: "/calendar",
    demoOnly: true,
  },
  {
    id: "create-event",
    target: '[data-tour="create-event-button"]',
    titleKey: "tour.create_event_title",
    descriptionKey: "tour.create_event_desc",
    placement: "bottom",
    page: "/calendar",
    interactive: true,
    demoOnly: true,
  },
  {
    id: "event-modal",
    target: '[data-tour="event-modal"]',
    titleKey: "tour.event_modal_title",
    descriptionKey: "tour.event_modal_desc",
    placement: "left",
    page: "/calendar",
    interactive: true,
    demoOnly: true,
    beforeAction: () => {
      // Click the create event button to open the modal
      const btn = document.querySelector('[data-tour="create-event-button"]') as HTMLElement | null;
      if (btn) btn.click();
    },
  },
  {
    id: "contacts-list",
    target: '[data-tour="contacts-list"]',
    titleKey: "tour.contacts_list_title",
    descriptionKey: "tour.contacts_list_desc",
    placement: "right",
    page: "/contacts",
    demoOnly: true,
  },
  {
    id: "settings-tabs",
    target: '[data-tour="settings-tabs"]',
    titleKey: "tour.settings_tabs_title",
    descriptionKey: "tour.settings_tabs_desc",
    placement: "right",
    page: "/settings",
    demoOnly: true,
  },
  {
    id: "nav-files",
    target: '[data-tour="nav-files"]',
    titleKey: "tour.files_title",
    descriptionKey: "tour.files_desc",
    placement: "right",
    demoOnly: true,
  },
  {
    id: "demo-banner",
    target: '[data-tour="demo-banner"]',
    titleKey: "tour.demo_banner_title",
    descriptionKey: "tour.demo_banner_desc",
    placement: "bottom",
    page: "/",
    demoOnly: true,
  },
  {
    id: "quota",
    target: '[data-tour="storage-quota"]',
    titleKey: "tour.quota_title",
    descriptionKey: "tour.quota_desc",
    placement: "right",
    demoOnly: true,
  },
];

/** Les étapes du SIS et du LMS, déclarées à part (lots 2 et 3), après le courrier. */
export const MODULE_TOUR_STEPS: TourStep[] = [...etapesSis(), ...etapesLms()];

export function getTourSteps(options: {
  isDemoMode: boolean;
  supportsCalendar: boolean;
  supportsWebDAV: boolean;
  /** Les droits de la session SIS ; nuls tant qu'elle n'est pas lue : aucune étape du SIS ni du LMS. */
  ecrans?: EcransAutorises | null;
  telephone?: boolean;
  modules?: TourStep[];
}): TourStep[] {
  let steps = [...BASE_TOUR_STEPS];

  if (!options.supportsCalendar) {
    steps = steps.filter((s) => s.id !== "nav-calendar");
  }

  if (options.isDemoMode) {
    const demoSteps = DEMO_TOUR_STEPS.filter((s) => {
      if (s.id === "nav-files" && !options.supportsWebDAV) return false;
      if ((s.id === "calendar-view" || s.id === "create-event" || s.id === "event-modal") && !options.supportsCalendar) return false;
      return true;
    });
    steps = [...steps, ...demoSteps];
  }

  // Les modules maison viennent avant la dernière étape amont (les raccourcis),
  // qui clôt la visite.
  const modules = (options.modules ?? MODULE_TOUR_STEPS).filter((s) => etapePermise(s, options.ecrans ?? null, !!options.telephone));
  const fin = steps.findIndex((s) => s.id === "shortcuts");
  if (fin >= 0) steps.splice(fin, 0, ...modules);
  else steps.push(...modules);

  return steps.filter((s) => etapePermise(s, options.ecrans ?? null, !!options.telephone));
}
