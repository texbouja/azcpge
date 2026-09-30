import { NextRequest, NextResponse } from 'next/server';
import { collesClotures } from '@/db/schema';
import { tracer } from '@/lib/sis/trace';
import { laColleEvaluee } from '@/lib/lms/planche-route';
import { absentsDeLaSeance, estEntiere, lesEvaluations } from '@/lib/lms/evaluation';
import { echec } from '@/lib/lms/reponses';

/**
 * POST /api/lms/colles/evaluations/cloture { creneauId, semaine } — **le
 * colleur clôt l'évaluation** de sa colle, une fois le rapport complété
 * (Sadik, 30 sept.) : chaque élève évalué entièrement, ou absent à l'appel, et l'appel
 * fait. Close, l'évaluation ne se modifie plus ; les rapports partent
 * encore.
 */
export async function POST(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const creneauId = typeof corps.creneauId === 'string' ? corps.creneauId : '';
    const semaine = typeof corps.semaine === 'string' ? corps.semaine : '';
    const c = await laColleEvaluee(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;
    if (c.etat !== 'ouverte') return NextResponse.json({ error: c.etat === 'a_venir' ? 'colle_a_venir' : 'evaluation_close' }, { status: 409 });
    if (!c.colle.appelFait) return NextResponse.json({ error: 'appel_a_faire' }, { status: 409 });

    const [evaluations, absents] = await Promise.all([
      lesEvaluations(c.acteur.base, creneauId, semaine, c.colle.seanceId),
      absentsDeLaSeance(c.acteur.base, c.colle.seanceId)
    ]);
    const manquant = c.colle.eleves.find((e) => !absents.has(e.id) && !evaluations.some((x) => x.eleveId === e.id && estEntiere(x.notes, c.grille)));
    if (manquant) return NextResponse.json({ error: 'evaluation_incomplete', eleveId: manquant.id }, { status: 409 });

    await c.acteur.base.insert(collesClotures).values({ creneauId, semaine, closePar: c.acteur.adresse }).onConflictDoNothing();
    await tracer({
      sujet: c.acteur.adresse,
      role: c.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'evaluation_de_colle',
      objetId: `${creneauId}|${semaine}`,
      detail: `close : ${evaluations.length} évaluée(s), ${absents.size} absent(s)`
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
