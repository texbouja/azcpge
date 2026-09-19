import { baseSis } from '@/db/client';
import { traces } from '@/db/schema';
import { logger } from '@/lib/logger';

/**
 * **Écrire une trace — en ajout seul, et sans jamais faire échouer l'acte.**
 *
 * S'y écrivent toute écriture, toute consultation sensible, et **tout refus de
 * portée** : une série de refus est le signe d'une tentative, et c'est la
 * raison pour laquelle on écrit aussi ce qui n'a pas eu lieu.
 *
 * Elle ne jette pas. Une inscription réussie que l'on annulerait parce que la
 * trace n'a pas pu s'écrire serait un échec pire que celui qu'on voulait
 * consigner — la base a déjà le fait, et le journal d'application reçoit
 * l'incident. La table, elle, interdit la modification par déclencheur : ce
 * qui entre ici n'en ressort pas.
 */
export type GenreTrace = 'ecriture' | 'consultation' | 'refus';

export interface Trace {
  /** L'adresse du centre de qui agit. */
  sujet: string;
  /** Le rôle sous lequel il agissait — ce qui explique un refus. */
  role: string;
  genre: GenreTrace;
  /** Le type d'objet, tel que le contrôle d'accès le nomme. */
  objet: string;
  objetId?: string;
  /** De quoi comprendre. **Jamais un secret, jamais une appréciation.** */
  detail?: string;
}

export async function tracer(trace: Trace): Promise<void> {
  try {
    await baseSis().insert(traces).values({
      id: crypto.randomUUID(),
      sujetId: trace.sujet,
      role: trace.role,
      genre: trace.genre,
      objet: trace.objet,
      objetId: trace.objetId ?? null,
      detail: trace.detail ?? null
    });
  } catch (error) {
    logger.error('SIS : la trace n’a pas pu s’écrire', {
      objet: trace.objet,
      genre: trace.genre,
      error: error instanceof Error ? error.message : 'inconnu'
    });
  }
}
