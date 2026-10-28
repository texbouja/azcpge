/**
 * **Le journal du centre** (chantier 0.18) — ce qui s'est passé, pour la
 * direction et l'administration.
 *
 * Posé dans l'UX et pour durer (Sadik, 4 oct.) : chaque sorte a ses données,
 * fixées ici, et la phrase se compose à l'écran, en français ou en anglais.
 * L'audit (`traces`) reste l'audit ; on n'écrit jamais ici son texte libre.
 *
 * **Noter ne fait jamais échouer le geste** : un journal manqué se
 * journalise, l'action, elle, a eu lieu.
 */
import type { baseSis } from '@/db/client';
import { evenements } from '@/db/schema';
import { logger } from '@/lib/logger';

type Base = ReturnType<typeof baseSis>;
type BaseOuTx = Base | Parameters<Parameters<Base['transaction']>[0]>[0];

/** Les sortes, et ce que chacune garde. */
export interface DonneesParSorte {
  /** Une personne a rejoint la plateforme. */
  arrivee: Record<string, never>;
  /** Un lot d'invitations est parti. */
  invitation: { invitees: number; refusees: number };
  /** Une publication a paru pour des élèves (jamais un espace entre professeurs). */
  publication: { titre: string; programmeePour: string | null };
  /** Une colle a été tenue : son évaluation close. */
  colle_tenue: { matiere: string; classe: string; groupe: string | null; debut: string; evaluees: number; absents: number };
  /** Des copies ont été enregistrées. */
  notes_saisies: { libelle: string; copies: number; chemin: 'saisie' | 'import' };
  /** Une épreuve a été rendue aux élèves. */
  epreuve_rendue: { libelle: string; copies: number };
  /** Une note rendue a été corrigée, ou toute l'épreuve par sa fourchette. */
  note_corrigee: { libelle: string; copies: number; epreuve: boolean; motif: string };
  /** Un compte a été ouvert dans l'annuaire. */
  compte_ouvert: { role: string };
  /** Un nouveau mot de passe : demandé par la personne, ou réinitialisé par la scolarité (0.15.3). */
  reinitialisation: { par: 'personne' | 'scolarite' };
  /**
   * L'encadrement TIPE (0.90) : des élèves confiés à un encadrant, ou retirés
   * de l'encadrement ; une demande de changement de matière tranchée.
   */
  tipe:
    | { geste: 'encadrement'; eleves: number; encadrant: string; matiere: string }
    | { geste: 'decoche'; eleves: number }
    | { geste: 'demande'; issue: 'acceptee' | 'refusee'; matiere: string; encadrant?: string };
  /**
   * Une réclamation d'élève (0.23.2) : déposée, ou close. L'objet est
   * l'élève (`personne`), le libellé ce qu'elle vise — une absence, une note.
   */
  reclamation: { geste: 'ouverte' | 'close'; nature: string; libelle: string };
}

export type SorteDEvenement = keyof DonneesParSorte;
export const SORTES: readonly SorteDEvenement[] = [
  'arrivee',
  'invitation',
  'publication',
  'colle_tenue',
  'notes_saisies',
  'epreuve_rendue',
  'note_corrigee',
  'compte_ouvert',
  'reinitialisation',
  'tipe',
  'reclamation'
];

export interface Evenement<S extends SorteDEvenement = SorteDEvenement> {
  sorte: S;
  acteur: string | null;
  objet?: string | null;
  objetId?: string | null;
  classeIds?: string[];
  donnees: DonneesParSorte[S];
}

export async function noter<S extends SorteDEvenement>(base: BaseOuTx, evenement: Evenement<S>): Promise<void> {
  try {
    await base.insert(evenements).values({
      id: crypto.randomUUID(),
      sorte: evenement.sorte,
      acteur: evenement.acteur?.trim().toLowerCase() ?? null,
      objet: evenement.objet ?? null,
      objetId: evenement.objetId ?? null,
      classeIds: evenement.classeIds ?? [],
      donnees: evenement.donnees
    });
  } catch (erreur) {
    logger.warn('SIS : un événement du journal n’a pas pu s’écrire', {
      sorte: evenement.sorte,
      error: erreur instanceof Error ? erreur.message : 'inconnu'
    });
  }
}
