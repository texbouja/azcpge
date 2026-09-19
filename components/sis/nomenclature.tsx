import { Users, UserRound, Upload, type LucideIcon } from "lucide-react";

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
  { id: "annuaire", ecrans: [INSCRIPTIONS, IMPORT] },
  { id: "moi", ecrans: [FICHE] },
];
