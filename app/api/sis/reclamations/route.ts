import { NextRequest, NextResponse } from 'next/server';
import { anneeScolaire, heureMuraleDuCentre } from '@/lib/sis/horloge';
import { lesReclamations } from '@/lib/sis/reclamations';
import { lecteurDe } from '@/lib/sis/reclamations-route';
import { logger } from '@/lib/logger';

/**
 * GET /api/sis/reclamations — **À traiter** pour la scolarité, toutes ; pour
 * l'élève, les siennes (chantier 0.23, lot 3). Ouvertes d'abord, la plus
 * ancienne en tête.
 */
export async function GET(request: NextRequest) {
  try {
    const r = await lecteurDe(request);
    if ('reponse' in r) return r.reponse;
    const { lecteur } = r;
    const liste = await lesReclamations(lecteur.base, { eleveId: lecteur.eleveId ?? undefined, annee: anneeScolaire(lecteur.aujourdhui) });
    return NextResponse.json({
      reclamations: liste.map(({ creeLe, closeLe, eleveEmail, dernierAuteur, ...l }) => ({
        ...l,
        creeLe: heureMuraleDuCentre(creeLe, lecteur.fuseau),
        closeLe: closeLe ? heureMuraleDuCentre(closeLe, lecteur.fuseau) : null,
        // L'élève a écrit le dernier : elle attend qu'on lui réponde.
        attend: l.etat === 'ouverte' && dernierAuteur === eleveEmail
      })),
      traiter: lecteur.traiter
    });
  } catch (error) {
    logger.error('SIS : les réclamations ne se lisent pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
