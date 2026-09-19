import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { matieres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { logger } from '@/lib/logger';

/**
 * GET /api/sis/matieres — de quoi remplir un choix de matière.
 *
 * Même garde que la liste des personnes : ce qu'un centre enseigne n'a pas à
 * se lire de l'extérieur. La liste est **fermée et extensible** — fermée pour
 * qu'elle ne dérive pas à la saisie, extensible pour qu'ouvrir une matière ne
 * demande pas de déploiement.
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'inscriptions', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const lignes = await baseSis()
      .select({ id: matieres.id, nom: matieres.nom, nomCourt: matieres.nomCourt })
      .from(matieres)
      .orderBy(matieres.rang, matieres.nom);

    return NextResponse.json({ matieres: lignes });
  } catch (error) {
    logger.error('SIS : la liste des matières a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
