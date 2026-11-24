import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { collesClotures } from '@/db/schema';
import { tracer } from '@/lib/sis/trace';
import { laColleEvaluee } from '@/lib/lms/planche-route';
import { echec } from '@/lib/lms/reponses';

/**
 * POST /api/lms/colles/evaluations/reouverture { creneauId, semaine } —
 * **rouvrir une colle close** (0.22.18 ; Sadik, 24 nov. 2026 : « donner la
 * main à la direction et aux colleurs originaux d'apporter des
 * modifications »). Son colleur, ou la direction : l'évaluation redevient
 * modifiable dans son écran, puis se reclôt. Une fiche corrigée dont le
 * rapport était parti se renvoie quand son colleur publie : la direction
 * corrige, elle ne publie pas en son nom.
 */
export async function POST(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const creneauId = typeof corps.creneauId === 'string' ? corps.creneauId : '';
    const semaine = typeof corps.semaine === 'string' ? corps.semaine : '';
    const c = await laColleEvaluee(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;
    if (c.etat !== 'close') return NextResponse.json({ error: 'evaluation_pas_close' }, { status: 409 });

    await c.acteur.base.delete(collesClotures).where(and(eq(collesClotures.creneauId, creneauId), eq(collesClotures.semaine, semaine)));
    await tracer({
      sujet: c.acteur.adresse,
      role: c.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'evaluation_de_colle',
      objetId: `${creneauId}|${semaine}`,
      detail: `rouverte${c.parLaDirection ? ' par la direction' : ''}`
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
