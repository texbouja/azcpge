import { NextResponse } from 'next/server';
import { ModeleRefuse } from '@/lib/sis/recommandations-modeles';
import { FichiersRefuses } from '@/lib/lms/fichiers';
import { logger } from '@/lib/logger';

export const ECRAN_DES_RECOMMANDATIONS = 'recommandations';

/** La réponse d'un échec : ce qui est refusé se dit, le reste se tait. */
export function refusDesRecommandations(error: unknown): NextResponse {
  if (error instanceof ModeleRefuse) {
    const statut = error.code === 'modele_inconnu' ? 404 : error.code === 'trop_lourd' ? 413 : error.code === 'pas_un_docx' ? 400 : 409;
    return NextResponse.json({ error: error.code }, { status: statut });
  }
  if (error instanceof FichiersRefuses) return NextResponse.json({ error: 'fichiers_refuses', code: error.code }, { status: 409 });
  logger.error('SIS : recommandations — l’opération a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
  return NextResponse.json({ error: 'indisponible' }, { status: 503 });
}

export const texte = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const idOuRien = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
