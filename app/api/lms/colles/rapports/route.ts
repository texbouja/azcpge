import { NextRequest, NextResponse } from 'next/server';
import { tracer } from '@/lib/sis/trace';
import { CompositionRefusee } from '@/lib/sis/typst';
import { colleurDuCreneau } from '@/lib/lms/planche-route';
import { laColle } from '@/lib/lms/planche';
import { estEntiere, laGrille, lesEvaluations, rapportAEnvoyer } from '@/lib/lms/evaluation';
import { composerLeRapport, envoyerLeRapport, nomDuRapport } from '@/lib/lms/rapport';
import { echec } from '@/lib/lms/reponses';
import { logger } from '@/lib/logger';

/**
 * GET  /api/lms/colles/rapports?creneau&semaine&eleve — le rapport d'un élève,
 *      en PDF, tel qu'il partirait ;
 * POST /api/lms/colles/rapports { creneauId, semaine } — **l'envoi** des
 *      rapports à envoyer (jamais partis, ou changés depuis), de l'adresse du
 *      colleur à celle de chaque élève.
 *
 * Au colleur du créneau seul (0.22, lot 8) ; pour tout autre, rien (404).
 */
async function contexte(request: NextRequest, creneauId: string, semaine: string) {
  const c = await colleurDuCreneau(request, creneauId);
  if ('reponse' in c) return { reponse: c.reponse } as const;
  const colle = await laColle(c.acteur.base, creneauId, semaine);
  if (!colle) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;
  const [grille, evaluations] = await Promise.all([laGrille(c.acteur.base, colle.matiereId, colle.annee), lesEvaluations(c.acteur.base, creneauId, semaine, colle.seanceId)]);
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

export async function POST(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const creneauId = typeof corps.creneauId === 'string' ? corps.creneauId : '';
    const semaine = typeof corps.semaine === 'string' ? corps.semaine : '';
    const c = await contexte(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;

    // Un rapport ne part que d'une fiche entière : un brouillon n'est la note de rien.
    const aEnvoyer = c.evaluations.filter((e) => !e.absent && estEntiere(e.notes, c.grille) && rapportAEnvoyer(e));
    const envoyes: string[] = [];
    const echecs: Array<{ eleveId: string; raison: string }> = [];
    // Un à un : l'échec d'un envoi n'arrête pas les autres, et se dit.
    for (const ev of aEnvoyer) {
      try {
        await envoyerLeRapport(c.acteur, c.colle, c.grille, ev, creneauId, semaine);
        envoyes.push(ev.eleveId);
      } catch (e) {
        const raison = e instanceof CompositionRefusee ? e.refus : e instanceof Error ? e.message : String(e);
        logger.warn('LMS : rapport de colle non envoyé', { eleveId: ev.eleveId, raison });
        echecs.push({ eleveId: ev.eleveId, raison });
      }
    }

    await tracer({
      sujet: c.acteur.adresse,
      role: c.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'rapport_de_colle',
      objetId: `${creneauId}|${semaine}`,
      detail: `envoyés ${envoyes.map((id) => c.colle.eleves.find((e) => e.id === id)?.nom).join(', ') || '—'}${echecs.length ? ` ; échecs ${echecs.length}` : ''}`
    });
    return NextResponse.json({ envoyes, echecs });
  } catch (error) {
    return echec(error);
  }
}
