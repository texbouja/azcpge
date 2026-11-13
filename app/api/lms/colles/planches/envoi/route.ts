import { NextRequest, NextResponse } from 'next/server';
import { colleurDuCreneau } from '@/lib/lms/planche-route';
import { laColle } from '@/lib/lms/planche';
import { envoyerLesPlanches } from '@/lib/lms/planche-envoi';
import { tracer } from '@/lib/sis/trace';
import { echec } from '@/lib/lms/reponses';

/**
 * POST /api/lms/colles/planches/envoi { creneauId, semaine } — **chaque élève
 * reçoit sa planche** (13 nov. 2026), en PDF A5, une planche par page, de
 * l'adresse du colleur ; au colleur du créneau seul, par son geste. Une
 * simulation (*Mes simulations*) passe par la même route.
 */
export async function POST(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const creneauId = typeof corps.creneauId === 'string' ? corps.creneauId : '';
    const semaine = typeof corps.semaine === 'string' ? corps.semaine : '';
    const c = await colleurDuCreneau(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;
    const colle = await laColle(c.acteur.base, creneauId, semaine);
    if (!colle) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

    const r = await envoyerLesPlanches(c.acteur, colle, creneauId, semaine);
    await tracer({
      sujet: c.acteur.adresse,
      role: c.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'planches_de_colle',
      objetId: `${creneauId}|${semaine}`,
      detail: `envoyées : ${r.envoyes.length}${r.sansPlanche.length ? `, ${r.sansPlanche.length} sans planche` : ''}${r.echecs.length ? `, ${r.echecs.length} échec(s)` : ''}`
    });
    return NextResponse.json({ envoyes: r.envoyes.length, sansPlanche: r.sansPlanche.length, echecs: r.echecs.length });
  } catch (error) {
    return echec(error);
  }
}
