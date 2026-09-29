import { NextRequest, NextResponse } from 'next/server';
import { tracer } from '@/lib/sis/trace';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { colleurDuCreneau } from '@/lib/lms/planche-route';
import { laColle } from '@/lib/lms/planche';
import { absentsDeLaSeance, baremeDe, ecrireLEvaluation, evaluationOuverte, laGrille, lesEvaluations, lireLesEvaluations, noteDe, rapportAEnvoyer } from '@/lib/lms/evaluation';
import { echec } from '@/lib/lms/reponses';

/**
 * GET / PUT /api/lms/colles/evaluations — **l'évaluation d'une colle** (0.22,
 * lot 7), élève par élève, au colleur du créneau seul ; pour tout autre, elle
 * n'existe pas (404). Elle s'ouvre au début de la colle, à l'heure murale du
 * centre.
 */
async function laColleDuColleur(request: NextRequest, creneauId: string, semaine: string) {
  const c = await colleurDuCreneau(request, creneauId);
  if ('reponse' in c) return { reponse: c.reponse } as const;
  const colle = await laColle(c.acteur.base, creneauId, semaine);
  if (!colle) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;
  const [grille, { fuseau }] = await Promise.all([laGrille(c.acteur.base, colle.matiereId, colle.annee), lireLaConfiguration(c.acteur.base)]);
  const ouverte = evaluationOuverte(colle.debut, heureMuraleDuCentre(new Date(), fuseau));
  return { ...c, colle, grille, ouverte } as const;
}

export async function GET(request: NextRequest) {
  try {
    const p = request.nextUrl.searchParams;
    const creneauId = p.get('creneau') ?? '';
    const semaine = p.get('semaine') ?? '';
    const c = await laColleDuColleur(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;
    const [evaluations, absents] = await Promise.all([
      lesEvaluations(c.acteur.base, creneauId, semaine, c.colle.seanceId),
      absentsDeLaSeance(c.acteur.base, c.colle.seanceId)
    ]);
    return NextResponse.json({
      ouverte: c.ouverte,
      /** La séance : son appel porte les absences (*Absences* du SIS). */
      seanceId: c.colle.seanceId,
      appelFait: c.colle.appelFait,
      bareme: baremeDe(c.grille),
      grille: c.grille,
      eleves: c.colle.eleves.map(({ email: _email, ...e }) => {
        const ev = evaluations.find((x) => x.eleveId === e.id);
        return {
          ...e,
          absent: absents.has(e.id),
          evaluation: ev && {
            observations: ev.observations,
            notes: ev.notes,
            note: noteDe(ev, c.grille),
            rapportEnvoyeLe: ev.rapportEnvoyeLe,
            rapportAEnvoyer: rapportAEnvoyer(ev)
          }
        };
      })
    });
  } catch (error) {
    return echec(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const creneauId = typeof corps.creneauId === 'string' ? corps.creneauId : '';
    const semaine = typeof corps.semaine === 'string' ? corps.semaine : '';
    const c = await laColleDuColleur(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;
    if (!c.ouverte) return NextResponse.json({ error: 'colle_a_venir' }, { status: 409 });
    // Une matière sans grille ne s'évalue pas : la direction la pose d'abord.
    if (!c.grille.length) return NextResponse.json({ error: 'grille_absente' }, { status: 409 });
    const lu = lireLesEvaluations(corps, c.grille);
    if (!lu.ok) return NextResponse.json({ error: lu.error, champs: [lu.champ], eleveId: lu.eleveId }, { status: 400 });
    // Une évaluation ne s'écrit que pour un élève de cette colle, cette semaine-là.
    const hors = lu.evaluations.find((e) => !c.colle.eleves.some((x) => x.id === e.eleveId));
    if (hors) return NextResponse.json({ error: 'eleve_hors_colle', eleveId: hors.eleveId }, { status: 400 });
    // Un absent à l'appel n'est pas évalué : son absence suit son cours dans *Absences*.
    const absents = await absentsDeLaSeance(c.acteur.base, c.colle.seanceId);
    const absent = lu.evaluations.find((e) => absents.has(e.eleveId));
    if (absent) return NextResponse.json({ error: 'eleve_absent', eleveId: absent.eleveId }, { status: 409 });

    for (const e of lu.evaluations) await ecrireLEvaluation(c.acteur.base, creneauId, semaine, e, c.acteur.adresse);

    await tracer({
      sujet: c.acteur.adresse,
      role: c.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'evaluation_de_colle',
      objetId: `${creneauId}|${semaine}`,
      detail: lu.evaluations
        .map((e) => `${c.colle.eleves.find((x) => x.id === e.eleveId)?.nom} ${noteDe({ ...e, absent: false }, c.grille)}`)
        .join(' ; ')
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
