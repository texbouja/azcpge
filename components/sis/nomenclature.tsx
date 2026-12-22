import {
  CalendarCheck,
  ChartColumnBig,
  ListTodo,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  FileStack,
  FileSignature,
  Crown,
  FileText,
  Gavel,
  GraduationCap,
  Lightbulb,
  UserCog,
  Grid3x3,
  MessageSquareText,
  MessageSquareWarning,
  ScrollText,
  ShieldUser,
  Sigma,
  UserRound,
  UserRoundPlus,
  UserStar,
  Users,
  UsersRound,
  type LucideIcon
} from "lucide-react";

/**
 * **La nomenclature du module — les écrans, et les thèmes qui les rangent.**
 *
 * Reprise de cpgesis (`features/coquille/nomenclature.tsx`), dont les thèmes
 * ont été éprouvés à l'usage : *Ma scolarité*, *Mes classes*, *Le temps*,
 * *Classes*, *Équipe*, *Le trimestre*, *Le centre*, *Moi*. Le périmètre 0.02
 * n'en active que deux — **L'annuaire** et **Moi** — les autres venant avec
 * les écrans du métier en 0.03. Reprendre le vocabulaire maintenant évite
 * qu'il se rejoue deux fois.
 *
 * La règle qui accompagnait cette liste chez cpgesis se reprend avec elle :
 * **tout écran qu'un rôle peut servir apparaît ici**, et un écran qui n'y
 * entre pas n'entre pas non plus dans la base. Cacher ne fait pas interdire —
 * le RBAC d'écran vérifie derrière, action par action — mais rien ne se
 * promet ici qui n'existe pas.
 */
export interface EcranSis {
  id: string;
  /**
   * Un nom littéral, quand l'entrée n'est pas un écran mais une portée : une
   * classe s'appelle « MPSI1 », ce qui ne se traduit pas. Absent, le libellé
   * vient des traductions de l'écran.
   */
  libelle?: string;
  /** L'effectif, montré à droite de l'entrée. */
  badge?: number;
  /**
   * La clé de traduction du titre de la section, quand plusieurs entrées
   * partagent un écran : quatre portées de l'annuaire s'appelleraient sinon
   * toutes « Inscriptions ».
   */
  intitule?: string;
  href: string;
  icone: LucideIcon;
  /** La clé du texte affiché quand l'écran est encore vide. */
  vide: string;
  /**
   * Le **droit** qui l'ouvre, quand il ne porte pas le nom de l'écran.
   *
   * L'écran des devoirs est protégé par `notes` : c'est d'elles qu'il s'agit
   * dès qu'on parle de qui voit et de qui écrit, et c'est ce nom-là que porte
   * la clause du remplaçant. Absent, le droit est l'identifiant.
   */
  droit?: string;
  /**
   * L'**action** qui l'ouvre, quand toutes ne se valent pas.
   *
   * *Saisie* ne s'ouvre qu'à qui écrit les notes : la montrer à un professeur
   * en lecture seule lui promettrait un écran dont chaque champ lui serait
   * refusé. Absent, il suffit d'avoir une action quelconque sur le droit.
   */
  action?: string;
}

export interface ThemeSis {
  id: string;
  ecrans: EcranSis[];
}

const INSCRIPTIONS: EcranSis = {
  id: "inscriptions",
  href: "/sis/inscriptions",
  icone: Users,
  vide: "inscriptions_vide",
};

/**
 * **Les quatre populations du centre sont des portées, pas des écrans.**
 *
 * Elles se rendent avec les droits d'`inscriptions` : une entrée de plus dans
 * la barre latérale ne doit pas devenir une ligne de plus dans le tableau des
 * droits, sans quoi il faudrait le reprendre à chaque rentrée.
 *
 * **Chacune se nomme par ce qu'elle contient.** Les quatre portaient le même
 * titre, « Inscriptions », parce qu'elles partagent le même écran : on ne
 * savait plus laquelle on regardait.
 */
const CANDIDATS: EcranSis = {
  id: "inscriptions",
  href: "/sis/inscriptions/candidats",
  // `user-round-arrow-left`, demandée, n'existe pas dans la version posée de
  // la bibliothèque d'icônes ; celle-ci en est la plus proche en attendant
  // l'arbitrage (plan 0.02.3, § 4).
  icone: UserRoundPlus,
  intitule: "section_candidats",
  vide: "candidats_vide",
};

const ELEVES: EcranSis = {
  id: "inscriptions",
  href: "/sis/inscriptions/eleves",
  icone: GraduationCap,
  intitule: "section_eleves",
  vide: "grille_vide",
};

const ENSEIGNANTS: EcranSis = {
  id: "inscriptions",
  href: "/sis/inscriptions/enseignants",
  icone: UserStar,
  intitule: "section_enseignants",
  vide: "enseignants_vide",
};

const ADMINISTRATION: EcranSis = {
  id: "inscriptions",
  href: "/sis/inscriptions/administration",
  icone: ShieldUser,
  intitule: "section_administration",
  vide: "administration_vide",
};

/**
 * **La direction** (Sadik, 29 sept.) — ses membres portent `superStaff`.
 * Sortis d'*Administration* pour que l'écran dise le rôle : chacun lit qui
 * dirige, seul l'administrateur applicatif y inscrit.
 */
const DIRECTION: EcranSis = {
  id: "inscriptions",
  href: "/sis/inscriptions/direction",
  icone: Crown,
  intitule: "section_direction",
  vide: "direction_vide",
};

/**
 * **Le temps du centre.** L'emploi du temps se consulte par tous — un élève a
 * le droit de savoir quand il a cours ; l'agenda porte les périodes de
 * l'année ; les absences se constatent devant la classe et se justifient à la
 * scolarité.
 */
const EDT: EcranSis = {
  id: "edt",
  href: "/sis/edt",
  icone: CalendarDays,
  vide: "edt_vide",
};

/**
 * **Ma semaine** (chantier 0.22) — ce que le professeur assure la semaine :
 * cours, préparations, colles, DS. Son agenda, pas celui de sa classe.
 */
const MA_SEMAINE: EcranSis = {
  id: "ma_semaine",
  href: "/sis/ma-semaine",
  icone: CalendarCheck,
  vide: "ma_semaine_vide",
};

/**
 * **Mes tâches** (chantier 0.29) — ce que le centre attend de la personne
 * (appel, cahier, planches, rapports, programme) et ce qu'elle se pose ; au
 * professeur et à l'élève.
 */
const TACHES: EcranSis = {
  id: "taches",
  href: "/sis/taches",
  icone: ListTodo,
  vide: "taches_vide",
};

const AGENDA: EcranSis = {
  id: "agenda",
  href: "/sis/agenda",
  icone: CalendarRange,
  vide: "agenda_vide",
};

/**
 * **L'absence, et non l'appel.** L'appel n'est qu'un geste — cocher les
 * absents d'une séance ; ce que le centre regarde, c'est ce que l'absence
 * devient : justifiée, ou comptée comme ne l'étant pas passé le délai du
 * règlement. Le geste s'ouvre en fenêtre depuis cet écran.
 */
/**
 * **Le colloscope** (chantier 0.22, lot 3) — une table sans dates par classe :
 * quel groupe passe chez quel colleur, semaine du cycle après semaine. Les
 * dates se calculent de la fenêtre posée dans l'Agenda.
 */
const COLLOSCOPE: EcranSis = {
  id: "colloscope",
  href: "/sis/colloscope",
  icone: Grid3x3,
  vide: "colloscope_vide",
};

/**
 * **Les groupes** (chantier 0.14) — de colle, de TP, de simulation de
 * l'oral. Des cohortes dans le code et la base ; à l'écran, des groupes, là
 * où l'inscription se fait : la direction les forme, les autres les
 * consomment (Sadik, 27 sept.).
 */
const COHORTES: EcranSis = {
  id: "cohortes",
  href: "/sis/groupes",
  icone: UsersRound,
  vide: "cohortes_vide",
};

const ABSENCES: EcranSis = {
  id: "absences",
  href: "/sis/absences",
  icone: ClipboardList,
  vide: "absences_vide",
};

/**
 * **La saisie — la porte d'entrée de toutes les notes**, et la rampe de leurs
 * rectifications (chantier 0.04, lot 4.1).
 *
 * Un devoir naît dans l'agenda et nulle part ailleurs (règle 6) : cet écran le
 * lit et le fait noter, il ne le crée pas.
 *
 * **Elle ne s'ouvre qu'à qui écrit.** La saisie n'est pas du ressort du
 * professeur ; la lui montrer en lecture seule lui promettrait un écran dont
 * chaque champ lui serait refusé.
 */
const SAISIE: EcranSis = {
  id: "saisie",
  href: "/sis/saisie",
  icone: FileText,
  droit: "notes",
  action: "saisir",
  vide: "devoirs_vide",
};

/**
 * **Les corrections** (chantier 0.99) — les copies corrigées par Claude : le
 * correcteur valide et livre son paquet ; la direction les voit toutes.
 */
const CORRECTIONS: EcranSis = {
  id: "corrections",
  href: "/sis/corrections",
  icone: FileCheck2,
  vide: "corrections_vide",
};

/**
 * **Les colles — leurs moyennes, comme *Moyennes* pour les DS** (0.22, lot 9).
 *
 * Son droit à lui (0081) : l'écran est celui de la classe, et l'élève, qui
 * lit ses notes, lit ses colles sur sa fiche.
 */
const COLLES: EcranSis = {
  id: "colles",
  href: "/sis/colles",
  icone: ClipboardCheck,
  droit: "colles",
  action: "consulter",
  vide: "colles_ecran_vide",
};

/**
 * **Rapports de colle** (chantier 0.22.2, lot 6) — les rapports, dès la
 * validation, énoncés compris ; filtrés, imprimables. Son droit à lui
 * (0101, 0185) : la direction, tout ; le professeur d'une classe, ses
 * matières dans ses classes (0.04.10) — le colleur sans classe ne l'a pas.
 */
const RAPPORTS_COLLES: EcranSis = {
  id: "rapports_colles",
  href: "/sis/rapports-de-colle",
  icone: FileStack,
  vide: "rapports_colles_vide",
};

/**
 * **Colles, l'écran de l'élève** (chantier 0.22.2, lot 1) — sa semaine de
 * colles et l'historique de ses résultats. Son droit à lui (0097) : l'écran
 * *Colles* de la classe n'est pas le sien.
 */
const MES_COLLES: EcranSis = {
  id: "mes_colles",
  href: "/sis/mes-colles",
  icone: ClipboardCheck,
  vide: "mes_colles_aucune_semaine",
};

/**
 * **Les appréciations — la plume du professeur** (règle 24).
 *
 * Exact pendant de la règle 1 : il perd la plume sur les notes, il garde
 * celle du commentaire. Un écran à soi, parce que la saisie des notes lui est
 * fermée : l'y loger l'aurait rendue inatteignable pour celui-là même qui
 * doit l'écrire.
 */
const APPRECIATIONS: EcranSis = {
  id: "appreciations",
  href: "/sis/appreciations",
  icone: MessageSquareText,
  vide: "appreciations_vide",
};

/**
 * **Le conseil de classe** (règles 15 à 18).
 *
 * Il naît dans l'agenda, et sa sélection de classes décide du périmètre du
 * rang. Le professeur y entre — il valide, et c'est un acte collectif que la
 * loi impose ; l'édition revient à la scolarité.
 */
const CONSEILS: EcranSis = {
  id: "conseils",
  href: "/sis/conseils",
  icone: Gavel,
  vide: "conseils_vide",
};

/**
 * **Les réclamations** (0.23) — celles des élèves, sur une absence ou une
 * note, que la scolarité traite. L'élève réclame depuis l'objet ; il n'a
 * pas cet écran.
 */
const RECLAMATIONS: EcranSis = {
  id: "reclamations",
  href: "/sis/reclamations",
  icone: MessageSquareWarning,
  droit: "reclamations",
  action: "consulter",
  vide: "reclamations_vide",
};

/**
 * **Le journal du centre** (0.18) — ce qui s'est passé : arrivées,
 * invitations, publications, colles tenues, notes, comptes. La direction et
 * l'administration le lisent.
 */
const JOURNAL: EcranSis = {
  id: "journal",
  href: "/sis/journal",
  icone: ScrollText,
  droit: "journal",
  action: "consulter",
  vide: "journal_vide",
};

/**
 * **L'audimat** (0.80) — la fréquentation de la plateforme, écran par
 * écran, page par page. sisadmin@ et les superStaff le lisent.
 */
const AUDIMAT: EcranSis = {
  id: "audimat",
  href: "/sis/audimat",
  icone: ChartColumnBig,
  droit: "audimat",
  action: "consulter",
  vide: "audimat_vide",
};

/**
 * **Les lettres de recommandation** (chantier 0.97) — les modèles de la
 * direction, les lettres des enseignants, les PDF des élèves.
 */
const RECOMMANDATIONS: EcranSis = {
  id: "recommandations",
  href: "/sis/recommandations",
  icone: FileSignature,
  vide: "recommandations_vide",
};

/**
 * **Le TIPE** (chantier 0.90) — *Encadrement*, l'écran de la direction : une
 * carte par encadrant, ses élèves cochés par classe.
 */
const TIPE_ENCADREMENT: EcranSis = {
  id: "tipe_encadrement",
  href: "/sis/tipe-encadrement",
  icone: UserCog,
  vide: "tipe_vide",
};

/** *Suivi des élèves* : les cartes TIPE — la direction, l'encadrant. */
const TIPE_SUIVI: EcranSis = {
  id: "tipe_suivi",
  href: "/sis/tipe-suivi",
  icone: Lightbulb,
  vide: "tipe_vide",
};

/** *Mon TIPE* (0.90.3) : l'écran de l'élève — sa carte, à plat. */
const MON_TIPE: EcranSis = {
  id: "mon_tipe",
  href: "/sis/mon-tipe",
  icone: Lightbulb,
  vide: "tipe_vide",
};

const FICHE: EcranSis = {
  id: "fiche",
  href: "/sis/fiche",
  icone: UserRound,
  vide: "fiche_vide",
};

/**
 * **Relevés de l'écrit** (chantier 0.04.10) — *Mes classes* et *Moyennes* en un
 * écran, deux onglets : *Par élève* (une carte par élève, les classes cochées
 * en tête ; `/sis/releves-ecrit/<id>` ouvre cette classe cochée), *Par
 * matière* (les grilles). Le droit des notes l'ouvre ; l'élève n'y lit que
 * son relevé.
 */
const RELEVES_ECRIT: EcranSis = {
  id: "releves_ecrit",
  href: "/sis/releves-ecrit",
  icone: Sigma,
  droit: "notes",
  action: "consulter",
  vide: "moyennes_vide",
};

/** Tous les écrans du périmètre, à plat — pour résoudre un permalien. */
/**
 * **Le segment d'adresse d'un écran** — `/sis/ma-semaine` → `ma-semaine`.
 * C'est lui que le permalien porte, et non l'identifiant : `ma_semaine`
 * n'est pas une adresse.
 */
/** La cible de la visite guidée (0.31) : l'adresse de l'écran, sans `/sis/`. */
export function cleDeVisite(ecran: Pick<EcranSis, "href">): string {
  return ecran.href.replace(/^\/sis\//, "").replace(/\//g, "-");
}

export function segmentDe(ecran: EcranSis): string {
  return ecran.href.split("/")[2] ?? "";
}

/**
 * **L'écran qu'un permalien ouvre**, parmi ceux que la personne peut voir :
 * celui dont l'adresse porte ce segment, sinon le premier permis.
 */
export function ecranDemande(visibles: EcranSis[], demande: string | undefined): EcranSis {
  const voulu = demande && ANCIENNES_ADRESSES[demande] ? ANCIENNES_ADRESSES[demande] : demande;
  return visibles.find((ecran) => segmentDe(ecran) === voulu) ?? visibles[0];
}

/**
 * **Les adresses d'avant** (0.04.10) : *Mes classes* et *Moyennes* sont les
 * deux onglets de *Relevés de l'écrit* ; leurs liens y mènent encore.
 */
export const ANCIENNES_ADRESSES: Record<string, string> = { classes: "releves-ecrit", moyennes: "releves-ecrit" };

export const ECRANS: EcranSis[] = [
  INSCRIPTIONS,
  MA_SEMAINE,
  TACHES,
  EDT,
  AGENDA,
  COLLOSCOPE,
  COHORTES,
  ABSENCES,
  SAISIE,
  CORRECTIONS,
  RELEVES_ECRIT,
  COLLES,
  RAPPORTS_COLLES,
  MES_COLLES,
  APPRECIATIONS,
  CONSEILS,
  RECOMMANDATIONS,
  RECLAMATIONS,
  JOURNAL,
  AUDIMAT,
  TIPE_ENCADREMENT,
  TIPE_SUIVI,
  MON_TIPE,
  FICHE
];

/**
 * Les thèmes du périmètre 0.02, dans l'ordre où ils se montrent. Un thème
 * dont aucun écran n'est permis ne se rend pas du tout : une section vide
 * annoncerait une porte qui n'existe pas.
 */
export const THEMES: ThemeSis[] = [
  /**
   * **En tête.** C'est par là qu'une personne entre dans la base — la porte
   * d'entrée de toute nouvelle information, élève ou enseignant (0.11) —, et
   * c'est ce qui justifie qu'elle passe devant le temps et la scolarité.
   */
  { id: "annuaire", ecrans: [CANDIDATS, ELEVES, COHORTES, ENSEIGNANTS, ADMINISTRATION, DIRECTION] },
  { id: "temps", ecrans: [MA_SEMAINE, TACHES, EDT, AGENDA, COLLOSCOPE] },
  /**
   * **La scolarité, et non les devoirs.** Le temps *programme* — un emploi du
   * temps, un agenda. Ce qui suit *constate* : qui était là, ce que la copie
   * valait, ce que la moyenne dit. Une section qui porte l'absence, la saisie
   * et les moyennes ne parle plus des devoirs (lot 4.2).
   */
  { id: "scolarite", ecrans: [ABSENCES, SAISIE, RELEVES_ECRIT, COLLES, MES_COLLES, RAPPORTS_COLLES, APPRECIATIONS, CONSEILS, RECOMMANDATIONS, CORRECTIONS] },
  /**
   * **La gestion de la plateforme** (0.80) : ce qu'on traite et ce qu'on
   * observe, hors de la vie des classes.
   */
  /** **Le TIPE** (0.90) : un domaine à lui, qui aura ses suites. */
  { id: "tipe", ecrans: [MON_TIPE, TIPE_SUIVI, TIPE_ENCADREMENT] },
  { id: "gestion", ecrans: [RECLAMATIONS, JOURNAL, AUDIMAT] },
  { id: "moi", ecrans: [FICHE] },
];

/**
 * **Une classe du centre, telle qu'elle se montre dans la barre latérale.**
 *
 * Elle vient de la base, pas d'une liste écrite ici : ouvrir une classe au
 * centre la fait apparaître sans qu'on redéploie.
 */
export interface ClasseSis {
  id: string;
  nom: string;
  effectif: number;
}
