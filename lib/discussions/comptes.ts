/**
 * **Le compte des discussions naît avec celui du socle** (chantier 0.95,
 * lot 5) — à l'invitation, comme la boîte. Il ne fait jamais échouer
 * l'invitation : la tâche de la nuit (`aligner.ts`) rattrape ce qui manque.
 */
import { logger } from '@/lib/logger';
import { localpart } from './regles';
import { jetonMas, mas } from './matrix';

export async function poserLeCompteSansBloquer(adresse: string, nom: string, sujet: string): Promise<void> {
  if (!process.env.MATRIX_MAS_SECRET) return;
  try {
    const m = mas(await jetonMas());
    const lp = localpart(adresse);
    if (!(await m.parNom(lp))) await m.creer(lp, nom || adresse, adresse.trim().toLowerCase(), sujet);
  } catch (error) {
    logger.warn('Discussions : le compte attendra la nuit', { error: error instanceof Error ? error.message : 'inconnu' });
  }
}
