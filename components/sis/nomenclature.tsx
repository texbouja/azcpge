import { CalendarDays, CalendarRange, ClipboardList, FileText, GraduationCap, ShieldUser, Upload, UserRound, UserRoundPlus, UserStar, Users, type LucideIcon } from "lucide-react";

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

const IMPORT: EcranSis = {
  id: "import",
  href: "/sis/import",
  icone: Upload,
  vide: "import_vide",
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
const ABSENCES: EcranSis = {
  id: "absences",
  href: "/sis/absences",
  icone: ClipboardList,
  vide: "absences_vide",
};

/**
 * **Les devoirs, et non les notes.** Ce que le centre programme est un devoir ;
 * les notes sont ce qu'il devient une fois corrigé. Un devoir naît dans
 * l'agenda et nulle part ailleurs (chantier 0.04, règle 6) : cet écran le lit
 * et le fait noter, il ne le crée pas.
 *
 * Son droit s'appelle `notes`, parce que c'est d'elles qu'il s'agit dès qu'on
 * parle de qui voit et de qui écrit.
 */
const DEVOIRS: EcranSis = {
  id: "devoirs",
  href: "/sis/devoirs",
  icone: FileText,
  droit: "notes",
  vide: "devoirs_vide",
};

const FICHE: EcranSis = {
  id: "fiche",
  href: "/sis/fiche",
  icone: UserRound,
  vide: "fiche_vide",
};

/** Tous les écrans du périmètre, à plat — pour résoudre un permalien. */
export const ECRANS: EcranSis[] = [INSCRIPTIONS, EDT, AGENDA, ABSENCES, DEVOIRS, FICHE, IMPORT];

/**
 * Les thèmes du périmètre 0.02, dans l'ordre où ils se montrent. Un thème
 * dont aucun écran n'est permis ne se rend pas du tout : une section vide
 * annoncerait une porte qui n'existe pas.
 */
export const THEMES: ThemeSis[] = [
  { id: "temps", ecrans: [EDT, AGENDA, ABSENCES, DEVOIRS] },
  { id: "annuaire", ecrans: [CANDIDATS, ELEVES, ENSEIGNANTS, ADMINISTRATION, IMPORT] },
  { id: "moi", ecrans: [FICHE] },
];

/**
 * **Une classe du centre, telle qu'elle se montre dans la barre latérale.**
 *
 * Elle vient de la base, pas d'une liste écrite ici : ouvrir une classe au
 * centre la fait apparaître sans qu'on redéploie. Son écran reste
 * `inscriptions` — c'est bien la même porte, regardée sous une autre portée.
 */
export interface ClasseSis {
  id: string;
  nom: string;
  effectif: number;
}

export function ecranDeClasse(classe: ClasseSis): EcranSis {
  return {
    id: "inscriptions",
    href: `/sis/inscriptions/${classe.id}`,
    icone: Users,
    vide: "grille_vide",
  };
}
