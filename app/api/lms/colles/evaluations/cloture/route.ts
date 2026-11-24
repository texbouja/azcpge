import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { collesClotures, evenements, seances } from '@/db/schema';
import { noter } from '@/lib/sis/evenements';
import { tracer } from '@/lib/sis/trace';
import { laColleEvaluee } from '@/lib/lms/planche-route';
import { absentsDeLaSeance, estEntiere, lesEvaluations } from '@/lib/lms/evaluation';
import { echec } from '@/lib/lms/reponses';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { laVoie } from '@/lib/lms/voie';
import { completer, publier, type Completion } from '@/lib/lms/publication';

/**
 * POST /api/lms/colles/evaluations/cloture { creneauId, semaine } — **le
 * colleur clôt l'évaluation** de sa colle, une fois le rapport complété
 * (Sadik, 30 sept.) : chaque élève évalué entièrement, ou absent à l'appel, et l'appel
 * fait. Close, l'évaluation ne se modifie plus.
 *
 * **Dans la voie de fin de semaine** (0.22.2, lot 4), la clôture publie le
 * rapport ; `enonce` coché, il est complet aussitôt — l'énoncé à l'écran,
 * le PDF parti. Dans la voie de l'intention, elle ne publie rien.
 */
export async function POST(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const creneauId = typeof corps.creneauId === 'string' ? corps.creneauId : '';
    const semaine = typeof corps.semaine === 'string' ? corps.semaine : '';
    const enonce = corps.enonce === true;
    const c = await laColleEvaluee(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;
    if (c.etat !== 'ouverte') return NextResponse.json({ error: c.etat === 'a_venir' ? 'colle_a_venir' : 'evaluation_close' }, { status: 409 });
    if (!c.colle.appelFait && !c.avantLaMiseEnService) return NextResponse.json({ error: 'appel_a_faire' }, { status: 409 });

    const [evaluations, absents] = await Promise.all([
      lesEvaluations(c.acteur.base, creneauId, semaine, c.colle.seanceId),
      absentsDeLaSeance(c.acteur.base, c.colle.seanceId)
    ]);
    // Avant la mise en service, rien n'était tenu de bout en bout : un élève sans fiche ne retient pas la
    // clôture, une fiche commencée, si (0.22.18).
    const manquant = c.colle.eleves.find((e) => {
      if (absents.has(e.id)) return false;
      const ev = evaluations.find((x) => x.eleveId === e.id);
      if (!ev) return !c.avantLaMiseEnService;
      return !estEntiere(ev.notes, c.grille);
    });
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

    const [seance] = await c.acteur.base.select({ classeId: seances.classeId }).from(seances).where(eq(seances.id, c.colle.seanceId)).limit(1);
    // Rouverte puis reclose (0.22.18) : la colle n'a été tenue qu'une fois.
    const [dejaTenue] = await c.acteur.base
      .select({ id: evenements.id })
      .from(evenements)
      .where(and(eq(evenements.sorte, 'colle_tenue'), eq(evenements.objetId, `${creneauId}|${semaine}`)))
      .limit(1);
    if (!dejaTenue) await noter(c.acteur.base, {
      sorte: 'colle_tenue',
      acteur: c.acteur.adresse,
      objet: 'colle',
      objetId: `${creneauId}|${semaine}`,
      classeIds: seance?.classeId ? [seance.classeId] : [],
      donnees: {
        matiere: c.colle.matiere,
        classe: c.colle.classe,
        groupe: c.colle.groupe ?? null,
        debut: c.colle.debut,
        evaluees: evaluations.length,
        absents: absents.size
      }
    });

    const personneId = await personneParAdresse(c.acteur.base, c.acteur.adresse);
    // La direction corrige ; elle ne publie pas au nom du colleur (0.22.18) : c'est lui qui renvoie.
    const { voie } = personneId && !c.parLaDirection ? await laVoie(c.acteur.base, personneId) : { voie: 'intention' as const };
    let completion: Completion | null = null;
    if (voie === 'fin_de_semaine') {
      await publier(c.acteur, creneauId, semaine, enonce);
      if (enonce) completion = await completer(c.acteur, c.colle, c.grille, creneauId, semaine);
    }
    return NextResponse.json({ ok: true, voie, publie: voie === 'fin_de_semaine', completion });
  } catch (error) {
    return echec(error);
  }
}
