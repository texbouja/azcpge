import { NextRequest, NextResponse } from 'next/server';
import { CompositionRefusee } from '@/lib/sis/typst';
import { colleurDuCreneau } from '@/lib/lms/planche-route';
import { laColle } from '@/lib/lms/planche';
import { estEntiere, laGrille, lesEvaluations } from '@/lib/lms/evaluation';
import { composerLeRapport, nomDuRapport } from '@/lib/lms/rapport';
import { echec } from '@/lib/lms/reponses';

/**
 * GET  /api/lms/colles/rapports?creneau&semaine&eleve — le rapport d'un élève,
 *      en PDF, tel qu'il partirait ;
 *
 * L'envoi passe par la publication (0.22.2, lot 4) : `publication`, et le
 * geste de fin de semaine, `completer`.
 *
 * Au colleur du créneau seul (0.22, lot 8) ; pour tout autre, rien (404).
 */
async function contexte(request: NextRequest, creneauId: string, semaine: string) {
  const c = await colleurDuCreneau(request, creneauId, semaine);
  if ('reponse' in c) return { reponse: c.reponse } as const;
  const colle = await laColle(c.acteur.base, creneauId, semaine);
  if (!colle) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;
  const [grille, evaluations] = await Promise.all([laGrille(c.acteur.base, { creneauId, semaine, matiereId: colle.matiereId, annee: colle.annee }), lesEvaluations(c.acteur.base, creneauId, semaine, colle.seanceId)]);
  return { ...c, colle, grille, evaluations } as const;
}

export async function GET(request: NextRequest) {
  try {
    const p = request.nextUrl.searchParams;
    const creneauId = p.get('creneau') ?? '';
    const semaine = p.get('semaine') ?? '';
    const c = await contexte(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;
    const ev = c.evaluations.find((e) => e.eleveId === p.get('eleve'));
    if (!ev) return NextResponse.json({ error: 'sans_evaluation' }, { status: 404 });
    if (!estEntiere(ev.notes, c.grille)) return NextResponse.json({ error: 'evaluation_incomplete' }, { status: 409 });
    try {
      const pdf = await composerLeRapport(c.acteur, c.colle, c.grille, ev, creneauId, semaine);
      return new NextResponse(new Uint8Array(pdf), {
        headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${nomDuRapport(c.colle, semaine)}"`, 'Cache-Control': 'no-store' }
      });
    } catch (e) {
      if (!(e instanceof CompositionRefusee)) throw e;
      return NextResponse.json({ error: 'composition', detail: e.detail.split('\n').find((l) => l.startsWith('error:')) ?? e.refus }, { status: 422 });
    }
  } catch (error) {
    return echec(error);
  }
}
