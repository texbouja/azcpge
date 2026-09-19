import { GraduationCap, Upload, UserPlus, UserRound, Users, type LucideIcon } from "lucide-react";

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
  href: string;
  icone: LucideIcon;
  /** La clé du texte affiché quand l'écran est encore vide. */
  vide: string;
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
 * **Les candidats et les enseignants sont des portées, pas des écrans.**
 *
 * Elles se rendent avec les droits d'`inscriptions` : une entrée de plus dans
 * la barre latérale ne doit pas devenir une ligne de plus dans le tableau des
 * droits, sans quoi il faudrait le reprendre à chaque rentrée.
 */
const CANDIDATS: EcranSis = {
  id: "inscriptions",
  href: "/sis/inscriptions/candidats",
  icone: UserPlus,
  vide: "candidats_vide",
};

const ENSEIGNANTS: EcranSis = {
  id: "inscriptions",
  href: "/sis/inscriptions/enseignants",
  icone: GraduationCap,
  vide: "enseignants_vide",
};

const IMPORT: EcranSis = {
  id: "import",
  href: "/sis/import",
  icone: Upload,
  vide: "import_vide",
};

const FICHE: EcranSis = {
  id: "fiche",
  href: "/sis/fiche",
  icone: UserRound,
  vide: "fiche_vide",
};

/** Tous les écrans du périmètre, à plat — pour résoudre un permalien. */
export const ECRANS: EcranSis[] = [INSCRIPTIONS, FICHE, IMPORT];

/**
 * Les thèmes du périmètre 0.02, dans l'ordre où ils se montrent. Un thème
 * dont aucun écran n'est permis ne se rend pas du tout : une section vide
 * annoncerait une porte qui n'existe pas.
 */
export const THEMES: ThemeSis[] = [
  { id: "annuaire", ecrans: [INSCRIPTIONS, CANDIDATS, ENSEIGNANTS, IMPORT] },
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
