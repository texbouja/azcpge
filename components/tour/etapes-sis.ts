import { THEMES, cleDeVisite, type EcranSis } from "@/components/sis/nomenclature";
import type { Exigence, TourStep } from "./tour-steps";

/**
 * **La visite du SIS** (chantier 0.31) — tirée de la nomenclature, avec la
 * règle d'ouverture de la barre : un écran se visite si la barre le montre.
 *
 * L'étape éclaire le lien de l'écran dans la barre, l'écran ouvert derrière.
 * La visite est de poste : au téléphone, la barre est un tiroir (0.31).
 */
interface Arret {
  href: string;
  /** La clé des textes : `tour.sis_<cle>_title`, `tour.sis_<cle>_desc`. */
  cle: string;
  exige?: Exigence[];
  sauf?: Exigence[];
}

const APPEL: Exigence = { ecran: "absences", action: "appeler" };

/** Dans l'ordre de la barre : l'annuaire, le temps, la scolarité, soi. */
const ARRETS: Arret[] = [
  { href: "/sis/inscriptions/eleves", cle: "eleves" },
  { href: "/sis/inscriptions/candidats", cle: "candidats" },
  { href: "/sis/groupes", cle: "groupes" },
  { href: "/sis/ma-semaine", cle: "ma_semaine" },
  { href: "/sis/taches", cle: "taches" },
  { href: "/sis/edt", cle: "edt" },
  { href: "/sis/agenda", cle: "agenda" },
  { href: "/sis/colloscope", cle: "colloscope" },
  { href: "/sis/classes", cle: "classes" },
  { href: "/sis/absences", cle: "appel", exige: [APPEL] },
  { href: "/sis/absences", cle: "absences", sauf: [APPEL] },
  { href: "/sis/saisie", cle: "saisie" },
  { href: "/sis/moyennes", cle: "moyennes" },
  { href: "/sis/colles", cle: "colles" },
  { href: "/sis/rapports-de-colle", cle: "rapports_colles" },
  { href: "/sis/mes-colles", cle: "mes_colles" },
  { href: "/sis/appreciations", cle: "appreciations" },
  { href: "/sis/conseils", cle: "conseils" },
  { href: "/sis/reclamations", cle: "reclamations" },
  { href: "/sis/fiche", cle: "fiche" },
];

const ECRANS = new Map(THEMES.flatMap((t) => t.ecrans).map((e) => [e.href, e]));

/** La règle de la barre : l'écran s'ouvre si son droit porte l'action, ou une action quelconque. */
const ouverture = (e: EcranSis): Exigence => ({ ecran: e.droit ?? e.id, action: e.action ?? "*" });

export function etapesSis(): TourStep[] {
  const tous = [...ECRANS.values()].map(ouverture);
  const etapes: TourStep[] = [
    { id: "sis-rail", target: '[data-tour="nav-sis"]', titleKey: "tour.sis_rail_title", descriptionKey: "tour.sis_rail_desc", placement: "right", surface: "poste", page: "/sis", exige: tous },
    { id: "sis-barre", target: '[data-tour="sis-barre"]', titleKey: "tour.sis_barre_title", descriptionKey: "tour.sis_barre_desc", placement: "right", surface: "poste", page: "/sis", exige: tous },
  ];
  for (const a of ARRETS) {
    const ecran = ECRANS.get(a.href);
    if (!ecran) continue;
    const exige = a.exige ?? [ouverture(ecran)];
    const commun = { titleKey: `tour.sis_${a.cle}_title`, descriptionKey: `tour.sis_${a.cle}_desc`, page: a.href, exige, sauf: a.sauf };
    etapes.push({ ...commun, id: `sis-${a.cle}`, target: `[data-tour="sis-ecran-${cleDeVisite(ecran)}"]`, placement: "right", surface: "poste" });
  }
  return etapes;
}
