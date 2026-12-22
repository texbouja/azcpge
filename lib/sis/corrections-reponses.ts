import { NextResponse } from 'next/server';
import { CorrectionRefusee } from '@/lib/sis/corrections';
import { logger } from '@/lib/logger';

/** La réponse d'un échec : ce qui est refusé se dit, le reste se tait. */
export function refusDesCorrections(error: unknown): NextResponse {
  if (error instanceof CorrectionRefusee) {
    const statut = error.code === 'copie_inconnue' ? 404 : error.code === 'valeur_invalide' ? 400 : error.code === 'copie_perdue' ? 502 : 409;
    return NextResponse.json({ error: error.code }, { status: statut });
  }
  logger.error('SIS : corrections — l’opération a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
  return NextResponse.json({ error: 'indisponible' }, { status: 503 });
}
