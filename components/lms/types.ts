import type { DonneesLms } from '@/lib/lms/barre';

/** Ce que `GET /api/lms/cours` rend. */
export interface Categorie {
  id: string;
  nom: string;
  abrege: string | null;
  couleur: string | null;
  /** La nature d'activité dont c'est la catégorie (0.20.3) ; nulle : une catégorie de *Mes cours*. */
  nature?: string | null;
}

export interface DonneesCours extends DonneesLms {
  categories: Categorie[];
  /** Toutes les matières : une publication d'activité choisit la sienne (0.20.10). */
  matieres?: Array<{ id: string; nom: string }>;
  administrer: boolean;
  fuseau: string;
  nouveaux: Record<string, number>;
  partages: boolean;
  classesDuNiveau: Record<string, Array<{ id: string; nom: string }>>;
  /** Les colles de l'année : comme colleur, comme élève (0.22, lot 6). */
  colles?: { colleur: boolean; eleve: boolean; programme?: boolean; simulations?: boolean };
  /** Le jour du centre : une cohorte passée sa fin est une archive. */
  aujourdhui?: string;
  /** Les éditeurs lui sont ouverts (0.32.9) : professeurs, direction, colleurs, élèves. */
  editeurs?: boolean;
  /** *Nouvelle annonce* lui est ouverte (0.34) : professeurs, staff, superStaff. */
  annoncer?: boolean;
  /**
   * Ses cohortes (0.20.1) ; `publier` : il peut leur adresser une publication ;
   * leur nature, et la catégorie de leur nature (0.20.3).
   */
  cohortes?: Array<{ id: string; nom: string; annee: string; debutLe: string; finLe: string; objectifs: string; publier: boolean; nature: string; categorieId: string | null; quiz?: boolean }>;
  /** Les cours de l'année ouverts aux quiz (`classe|matière`, 0.68.2). */
  quizCours?: string[];
}

/** Ce qu'on regarde : un cours, un espace commun, ce qu'on m'a partagé. */
export type Portee =
  | { genre: 'cours'; classeId: string; matiereId: string }
  | { genre: 'espace'; id: string }
  | { genre: 'cohorte'; id: string }
  | { genre: 'partages' };

export interface Resume {
  id: string;
  titre: string;
  description: string | null;
  categorieId: string;
  auteur: string;
  publieeLe: string | null;
  /** L'heure murale du centre, calculée au serveur (0.24). */
  publieeLeMurale: string | null;
  programmeePour: string | null;
  retireeLe: string | null;
  echec: string | null;
  pieces: number;
  nouveau: boolean;
  modifiable: boolean;
  /** Son quiz (0.68.4) : son ouverture ; pour l'élève, sa copie et sa note ; pour qui l'écrit, ses copies. */
  quiz?: { ouverture: "brouillon" | "a_venir" | "ouvert" | "ferme" | "retire"; rendu: boolean; note: number | null; copies?: number };
}

export interface Detail {
  publication: {
    id: string;
    titre: string;
    description: string | null;
    categorieId: string;
    matiereId: string;
    espace: string | null;
    auteur: string;
    publieeLe: string | null;
    publieeLeMurale: string | null;
    programmeePour: string | null;
    retireeLe: string | null;
    modifieeLe: string | null;
    prevenir: boolean;
    /** L'auteur la ferme à la direction (0.20.7). */
    directionAccede: boolean;
    solutions: boolean;
    echec: string | null;
    classeIds: string[];
    droits: Array<{ adresse: string; acces: 'lecture' | 'ecriture' }>;
    modifiable: boolean;
    auteurEstMoi: boolean;
    /** Adressée à des activités toutes passées leur fin : elle se reprend, ne se modifie plus. */
    archivee?: boolean;
    /** Le quiz qu'elle porte (0.68.4) : celui que les élèves remplissent. */
    formulaireId?: string | null;
    /** Le fichier `.quiz.json` de son quiz, à son auteur seul : de quoi le corriger. */
    quizDocument?: string | null;
  };
  lmsId: string | null;
  /** Les documents de Contenu liés (0.32.5) ; un nom nul : le document n'y est plus. */
  documents?: Array<{ id: string; nom: string | null; document?: string }>;
  pieces: Array<{
    id: string;
    nom: string;
    type: string | null;
    taille: number | null;
    blobId: string | null;
    programmeePour: string | null;
    enAttente: boolean;
    /** La pièce qu'accompagne celle-ci (0.32.4) : une image ou le PDF d'un document. */
    rattacheeA?: string | null;
  }>;
}

/** Ce que `GET /api/lms/mur` rend d'une annonce (0.34). */
export interface AnnonceVue {
  id: string;
  auteur: string;
  nom: string;
  /** L'heure murale du centre, `AAAA-MM-JJTHH:MM`. */
  emiseLe: string;
  /** La dernière retouche de l'auteur, à la même heure murale ; nulle sinon (0.34.3). */
  modifieeLe: string | null;
  /** Épinglée par le superStaff : en tête du mur (0.34.3). */
  epinglee: boolean;
  titre: string;
  texte: string;
  lien: string | null;
  /** Ce que le menu de la carte offre à ce lecteur (0.34.3). */
  gestes: { modifier: boolean; retirer: boolean; epingler: boolean };
  /** Les commentaires non masqués. */
  commentaires: number;
  /** Ses fichiers joints (0.66) : le texte les appelle par `![[nom]]`. */
  fichiers: Array<{ nom: string; taille: number }>;
  /** Le nom de son illustration (0.66), sur la carte et à `![[illustration]]` ; nulle s'il n'y en a pas. */
  illustration: string | null;
}

/** Ce que `GET /api/lms/mur/public` rend : les élèves par classe, les professeurs par matière (0.34). */
/** **Un article du blog**, tel que sa carte le montre (0.36). */
export interface ArticleVue {
  id: string;
  auteur: string;
  nom: string;
  titre: string;
  resume: string;
  /** L'heure murale du centre ; nulle : un brouillon. */
  publieLe: string | null;
  creeLe: string;
  modifieLe: string | null;
  epingle: boolean;
  /** Le temps de lecture, en minutes. */
  minutes: number;
  etiquettes: string[];
  commentaires: number;
  gestes: { modifier: boolean; retirer: boolean; epingler: boolean };
  /** Ses fichiers joints (0.66) : le texte les appelle par `![[nom]]`. */
  fichiers: Array<{ nom: string; taille: number }>;
  /** Le nom de son illustration (0.66), sur la carte et à `![[illustration]]` ; nulle s'il n'y en a pas. */
  illustration: string | null;
  /** Le public visé (27 oct.) : des filières, des années du cycle ; vides, tout le centre. */
  public?: { filieres: string[]; annees: number[] };
}

/** Un article ouvert : sa carte, et son texte (0.36). */
export interface ArticleLu extends ArticleVue {
  texte: string;
  commenter: boolean;
  /**
   * L'article lié à Contenu (0.32.15) : le document de l'auteur, lu vivant —
   * la page lue, les fichiers de son dossier, et le projet s'il en est un.
   * `null` : le document n'est plus là.
   */
  document?: { id: string; nom: string; fichiers: string[]; projet: import("@/lib/lms/projet").Projet | null; page: string } | null;
}

/** Ce que `GET /api/lms/mur/:id` rend à l'auteur qui modifie (0.34.3). */
export interface AnnonceAModifier {
  origine: string;
  titre: string;
  texte: string;
  classes: string[];
  personnes: string[];
  /** Ce que l'auteur réécrit et n'a pas encore publié (0.34.7). */
  edition: import('@/db/schema/annonces').EditionDAnnonce | null;
}

export interface PublicPossible {
  classes: Array<{ id: string; nom: string }>;
  eleves: Array<{ id: string; nom: string; classeIds: string[] }>;
  matieres: Array<{ id: string; nom: string; professeurIds: string[] }>;
  professeurs: Array<{ id: string; nom: string }>;
}
