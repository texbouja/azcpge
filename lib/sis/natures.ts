/**
 * **Les natures du temps — leur sens, et leurs valeurs d'origine.**
 *
 * Depuis 0.03.10, la liste vit dans la table `natures_du_temps`, que la
 * direction règle (Paramètres › Types et natures) : ce qui est proposé, les
 * libellés, ce qu'une nature fait au calcul. Restent ici les clés des
 * natures dont le socle connaît le sens (colle, simulation, TIPE…), et les
 * valeurs d'origine, posées par la migration 0164 — le calcul s'en sert
 * quand la base ne dit rien.
 *
 * Elles vivaient à plusieurs endroits : les contraintes de la base, les
 * routes, les formulaires. Le TD est entré dans trois d'entre eux et la route
 * qui pose une règle a continué de le refuser pendant que le formulaire le
 * proposait. C'est le défaut ordinaire d'une règle écrite plusieurs fois :
 * c'est l'endroit qu'on a oublié qui parle en dernier.
 *
 * **Deux plans, et une séance qui les traverse.** Une *règle* engendre ce qui
 * se répète : un cours, un TD, un TP, une préparation. Une *période* pose ce
 * qui a une durée sans récurrence : des vacances, un DS, un conseil. Les deux
 * descendent dans les mêmes grilles — et une séance descendue d'une période
 * **garde la nature de sa période**. Elle valait `preparation` jusqu'au
 * 20 sept., ce qui perdait l'information au passage : un DS de quatre heures
 * s'affichait comme une préparation sans nom.
 */

/** Ce qu'une règle engendre — ce qui se répète, semaine après semaine. */
export const NATURES_DE_REGLE = ['cours', 'td', 'tp', 'preparation', 'tipe'] as const;

/** **Les natures qui admettent un intervenant** (0.03.6) : une préparation peut être tenue par un autre professeur que celui du cours. */
export const NATURES_A_INTERVENANT: readonly string[] = ['preparation'];

/**
 * **Le TIPE** (chantier 0.90) : une séance de la classe, posée par une
 * règle, **sans matière** — tous ses encadrants y sont. Et une nature de
 * période, l'**échéance**, qui ne descend pas : elle borne une étape.
 */
export const NATURE_DU_TIPE = 'tipe';

/** La sorte d'une échéance TIPE : le concours (portail SCEI), ou le centre. */
export const SORTES_D_ECHEANCE = ['concours', 'centre'] as const;
export type SorteDEcheance = (typeof SORTES_D_ECHEANCE)[number];

export function sorteDEcheance(v: unknown): SorteDEcheance {
  return v === 'concours' ? 'concours' : 'centre';
}

/** Ce qu'une période pose — ce qui a une durée et pas de récurrence. */
export const NATURES_DE_PERIODE = [
  'trimestre',
  'vacance',
  'concentration',
  'conseil',
  'atelier',
  'devoir',
  'concours',
  'colloscope',
  'colle',
  'tipe'
] as const;

/**
 * **Ce qui encadre sans rien poser.** Le trimestre découpe l'année (migration
 * 0014) ; le colloscope borne les semaines de colle d'une classe (chantier
 * 0.22) — les colles se calculent, elles ne descendent pas en séances.
 * Aucune séance ne porte ces natures.
 */
export const NATURES_QUI_N_ENCADRENT_QUE = ['trimestre', 'colloscope'] as const;

/**
 * **Le conseil de classe ne se pose plus dans l'Agenda** (Sadik, 24 oct.) : il
 * ne dure que quelques heures, et sera posé en son temps par son propre geste,
 * qui résiliera lui-même les séances de son créneau. La nature reste en base
 * pour ce qui existe ; l'Agenda ne la propose ni ne la montre.
 */
export const NATURES_HORS_DE_L_AGENDA = ['conseil', 'colles_du_trimestre'] as const;

/**
 * **La colonne des colles d'un trimestre** (0.04.14) : l'événement que la
 * plateforme pose sous le devoir « Colle » d'une matière — hors de l'Agenda,
 * sans séance, hors des natures que la direction règle. Il n'existe que pour
 * porter la moyenne de colles du trimestre.
 */
export const NATURE_DES_COLLES_DU_TRIMESTRE = 'colles_du_trimestre';

/**
 * **Le rattrapage d'une colle** (chantier 0.22) : un événement de l'Agenda,
 * attaché à une classe et à des groupes de colle, qui se publie comme un DS.
 * Il ne descend pas par l'intégration de l'Agenda : il vise des groupes, pas
 * des classes, et la poussée des séances ne sait pas les porter.
 */
export const NATURE_DU_RATTRAPAGE = 'colle';

/**
 * **Le groupe d'un rattrapage** (0.22.16, lot 3) — les élèves qu'il réunit,
 * dans une série à lui. Une nature à part, et non `colle` : le groupe de
 * colle d'un élève reste son groupe G, que le colloscope fait tourner ; le
 * groupe d'un rattrapage ne vit que pour sa séance, et ne se montre ni au
 * colloscope ni à l'écran des groupes.
 */
export const NATURE_DU_GROUPE_DE_RATTRAPAGE = 'rattrapage';

/**
 * **L'activité, nature de l'Agenda** (0.20.10) : un événement d'une activité
 * du LMS porte cette nature du socle, et son activité par `periodes_cohortes`.
 */
export const NATURE_DE_L_ACTIVITE = 'activite';

/**
 * **La colle est une séance** (AGENTS.md, 27 sept.), d'un genre à part : un
 * colleur et un lieu fixes, un groupe qui tourne. Elle descend du colloscope
 * par son propre *Intégrer*, pas d'une règle ni d'une période.
 */
export const NATURE_DE_LA_COLLE = 'colle';

/**
 * **La simulation de l'oral** (0.14, lot 6) : une colle hors évaluation, dont
 * les séances portent leur propre nature.
 */
export const NATURE_DE_LA_SIMULATION = 'simulation';

/** Les séances qu'un colloscope pose : ni l'affectation ni la classe ne les tiennent, un colleur. */
export const NATURES_DE_COLLOSCOPE = [NATURE_DE_LA_COLLE, NATURE_DE_LA_SIMULATION] as const;
export type NatureDeColloscope = (typeof NATURES_DE_COLLOSCOPE)[number];

/** La nature de colloscope qu'une requête demande ; la colle, à défaut. */
export function natureDeColloscope(v: unknown): NatureDeColloscope {
  return v === NATURE_DE_LA_SIMULATION ? NATURE_DE_LA_SIMULATION : NATURE_DE_LA_COLLE;
}

/**
 * **Les périodes spéciales sont des non-événements** (Sadik, 25 oct.) :
 * vacances, concentrations, concours blancs se signalent par l'interruption
 * des activités régulières, et n'occupent aucun créneau par elles-mêmes. Le
 * calcul du temps en retire les séances des règles (0.03.2) ; leurs propres
 * programmes — l'épreuve d'un concours blanc, une séance pendant les
 * vacances — se posent à part, par une règle ou un événement de l'Agenda.
 */
export const NATURES_SPECIALES = ['vacance', 'concentration', 'concours'] as const;

const SANS_SEANCE: ReadonlySet<string> = new Set([...NATURES_QUI_N_ENCADRENT_QUE, NATURE_DU_RATTRAPAGE, NATURE_DU_TIPE]);
const SPECIALES: ReadonlySet<string> = new Set(NATURES_SPECIALES);

/**
 * **Une nature du temps, telle que la direction la règle** (chantier
 * 0.03.10, `natures_du_temps`). Les listes ci-dessus en sont les valeurs
 * d'origine, et le sens des natures du socle (`systeme`).
 */
export type ComportementDePeriode = 'pose' | 'interrompt' | 'remplace' | 'rien';
export interface NatureDuTemps {
  id: string;
  libelle: string;
  libelleAgenda: string | null;
  /** Un *Type* de l'emploi du temps. */
  regle: boolean;
  /** Une *Nature* de l'Agenda. */
  periode: boolean;
  comportement: ComportementDePeriode;
  intervenant: boolean;
  systeme: boolean;
  rang: number;
}

/** Ce que les natures font au calcul du temps : celles qui interrompent les règles, celles qui posent des séances. */
export interface Comportements {
  /** Les journées entières, comme les vacances. */
  interrompent: ReadonlySet<string>;
  posent: ReadonlySet<string>;
  /** Intégrée, ses séances prennent la place de ce qui croise ses heures (Sadik, 1er nov.). */
  remplacent: ReadonlySet<string>;
  intervenant: ReadonlySet<string>;
}

export function comportementsDe(natures: readonly Pick<NatureDuTemps, 'id' | 'comportement' | 'intervenant'>[]): Comportements {
  return {
    interrompent: new Set(natures.filter((n) => n.comportement === 'interrompt').map((n) => n.id)),
    posent: new Set(natures.filter((n) => n.comportement === 'pose').map((n) => n.id)),
    remplacent: new Set(natures.filter((n) => n.comportement === 'remplace').map((n) => n.id)),
    intervenant: new Set(natures.filter((n) => n.intervenant).map((n) => n.id))
  };
}

/** Les comportements d'origine : ceux que la migration 0164 a posés. Pour un calcul sans la base. */
export const COMPORTEMENTS_PAR_DEFAUT: Comportements = {
  interrompent: SPECIALES,
  posent: new Set(),
  // Le devoir, l'atelier, le conseil : ils remplaçaient sous `pose` jusqu'à la migration 0166.
  remplacent: new Set(NATURES_DE_PERIODE.filter((n) => !SANS_SEANCE.has(n) && !SPECIALES.has(n))),
  intervenant: new Set(['preparation'])
};

/** Une période de cette nature pose-t-elle des séances quand on l'intègre ? Qu'elle pose ou qu'elle remplace. */
export function descendEnSeances(nature: string, c: Comportements = COMPORTEMENTS_PAR_DEFAUT): boolean {
  return c.posent.has(nature) || c.remplacent.has(nature);
}

/**
 * **Une nature ajoutée par la direction** : sa clé est tirée au hasard,
 * préfixée `n-`. Elle seule s'efface ; une nature d'origine, que le code
 * peut désigner par sa clé (le devoir, le concours blanc), se décoche.
 */
export const estAjoutee = (id: string): boolean => id.startsWith('n-');

/** Le libellé d'une nature : celui de la table, sinon le mot d'origine, sinon la clé. `agenda` : celui de l'Agenda. */
export function libelleDeLaNature(natures: readonly NatureDuTemps[] | null | undefined, id: string, agenda = false): string {
  const n = natures?.find((x) => x.id === id);
  if (n) return (agenda && n.libelleAgenda) || n.libelle;
  return (MOT_DE_LA_NATURE as Record<string, string>)[id] ?? id;
}

type NatureSansSeance = (typeof NATURES_QUI_N_ENCADRENT_QUE)[number] | typeof NATURE_DU_RATTRAPAGE | typeof NATURE_DU_TIPE;

/** Tout ce qu'une séance peut être : ce qui se répète, et ce qui descend. */
export const NATURES_DE_SEANCE = [
  ...NATURES_DE_REGLE,
  ...NATURES_DE_PERIODE.filter(
    (n): n is Exclude<(typeof NATURES_DE_PERIODE)[number], NatureSansSeance> => !SANS_SEANCE.has(n)
  ),
  NATURE_DE_LA_COLLE,
  NATURE_DE_LA_SIMULATION
] as const;

/**
 * Le mot d'origine de chaque nature : les libellés que la migration 0164 a
 * posés, et ce qu'on dit quand la table n'est pas lue (`libelleDeLaNature`).
 */
export const MOT_DE_LA_NATURE: Record<(typeof NATURES_DE_SEANCE)[number], string> = {
  cours: 'Cours',
  td: 'TD',
  tp: 'TP',
  preparation: 'Préparation',
  tipe: 'TIPE',
  vacance: 'Vacances',
  concentration: 'Concentration',
  conseil: 'Conseil de classe',
  atelier: 'Atelier',
  devoir: 'Devoir surveillé',
  concours: 'Concours blanc',
  colle: 'Colle',
  simulation: 'Simulation de l’oral'
};
