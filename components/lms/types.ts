import type { DonneesLms } from '@/lib/lms/barre';

/** Ce que `GET /api/lms/cours` rend. */
export interface Categorie {
  id: string;
  nom: string;
  abrege: string | null;
  couleur: string | null;
}

export interface DonneesCours extends DonneesLms {
  categories: Categorie[];
  administrer: boolean;
  fuseau: string;
  nouveaux: Record<string, number>;
  partages: boolean;
  classesDuNiveau: Record<string, Array<{ id: string; nom: string }>>;
  /** Les colles de l'année : comme colleur, comme élève (0.22, lot 6). */
  colles?: { colleur: boolean; eleve: boolean };
  /** Pour la direction : qui enseigne chaque cours, par `classeId|matiereId`. */
  enseignants?: Record<string, string[]>;
  /** Pour la direction : la dernière publication visible de chaque cours. */
  dernieres?: Record<string, { titre: string; publieeLe: string; publieeLeMurale: string; categorieId: string }>;
  /** Pour la direction : le cahier de textes de chaque cours, séances faites et sans entrée (0.25). */
  cahiers?: Record<string, { passees: number; sansEntree: number }>;
  /** Le jour du centre : une cohorte passée sa fin est une archive. */
  aujourdhui?: string;
  /** Ses cohortes (0.20.1) ; `publier` : il peut leur adresser une publication. */
  cohortes?: Array<{ id: string; nom: string; annee: string; finLe: string; publier: boolean }>;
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
    echec: string | null;
    classeIds: string[];
    droits: Array<{ adresse: string; acces: 'lecture' | 'ecriture' }>;
    modifiable: boolean;
    auteurEstMoi: boolean;
    /** Adressée à des activités toutes passées leur fin : elle se reprend, ne se modifie plus. */
    archivee?: boolean;
  };
  lmsId: string | null;
  pieces: Array<{
    id: string;
    nom: string;
    type: string | null;
    taille: number | null;
    blobId: string | null;
    programmeePour: string | null;
    enAttente: boolean;
  }>;
}
