import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { collesClotures } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { acteurDe, type Acteur } from '@/lib/lms/acces';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { collesDuColleur } from '@/lib/lms/colles';
import { laColle } from '@/lib/lms/planche';
import { estEntiere, etatDeLEvaluation, laGrille, lesEvaluations, rapportAEnvoyer } from '@/lib/lms/evaluation';
import { completer, publicationDe } from '@/lib/lms/publication';
import { laVoie } from '@/lib/lms/voie';
import { lundiDe } from '@/lib/sis/colles-dates';
import { jourDecale } from '@/lib/sis/recurrence';
import { echec } from '@/lib/lms/reponses';

/**
 * GET  /api/lms/colles/completer?semaine=<lundi> — les colles de la semaine
 *      dont les rapports attendent d'être rendus complets ;
 * POST /api/lms/colles/completer { semaine } — **le geste de fin de semaine**
 *      (0.22.2, lot 4) : pour toutes ces colles, l'énoncé à l'écran et le PDF
 *      de chaque rapport, de l'adresse du colleur.
 *
 * `nature` : les colles, ou les simulations (*Mes simulations*, 0.33) — le
 * geste de l'un ne touche pas l'autre.
 *
 * Une colle y entre close, et publiée — ou close dans la voie de fin de
 * semaine, où la clôture vaut publication. Les colles se lisent par la
 * session : on ne complète que les siennes.
 */
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

const natureDe = (v: unknown) => (v === 'simulation' ? 'simulation' : 'colle');

async function enAttente(acteur: Acteur, personneId: string, semaine: string, nature: string) {
  const { voie } = await laVoie(acteur.base, personneId);
  const colles = await collesDuColleur(acteur.base, personneId, semaine, jourDecale(semaine, 7), [nature]);
  const attente = [];
  for (const x of colles) {
    if (!x.creneauId) continue;
    const colle = await laColle(acteur.base, x.creneauId, semaine);
    if (!colle) continue;
    const [cloture] = await acteur.base
      .select({ closeLe: collesClotures.closeLe })
      .from(collesClotures)
      .where(and(eq(collesClotures.creneauId, x.creneauId), eq(collesClotures.semaine, semaine)))
      .limit(1);
    if (etatDeLEvaluation(colle.debut, colle.fin, acteur.maintenant, !!cloture) !== 'close') continue;
    if (voie !== 'fin_de_semaine' && !(await publicationDe(acteur, x.creneauId, semaine))) continue;
    const grille = await laGrille(acteur.base, { creneauId: x.creneauId, semaine, matiereId: colle.matiereId, annee: colle.annee });
    const evaluations = await lesEvaluations(acteur.base, x.creneauId, semaine, colle.seanceId);
    const n = evaluations.filter((e) => !e.absent && estEntiere(e.notes, grille) && rapportAEnvoyer(e)).length;
    if (n > 0) attente.push({ creneauId: x.creneauId, colle, grille, n, titre: `${x.classe} · ${x.matiere ?? ''} · ${x.groupe ?? ''}` });
  }
  return attente;
}

async function contexte(request: NextRequest, semaineDemandee: unknown) {
  const verdict = await exigerEcran(request, 'lms', 'publier');
  if (!verdict.ok) return { reponse: verdict.reponse } as const;
  if (typeof semaineDemandee !== 'string' || !JOUR.test(semaineDemandee)) return { reponse: NextResponse.json({ error: 'semaine_invalide' }, { status: 400 }) } as const;
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) } as const;
  const personneId = await personneParAdresse(acteur.base, acteur.adresse);
  if (!personneId) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;
  return { verdict, acteur, personneId, semaine: lundiDe(semaineDemandee) } as const;
}

export async function GET(request: NextRequest) {
  try {
    const c = await contexte(request, request.nextUrl.searchParams.get('semaine'));
    if ('reponse' in c) return c.reponse;
    const attente = await enAttente(c.acteur, c.personneId, c.semaine, natureDe(request.nextUrl.searchParams.get('nature')));
    return NextResponse.json({ colles: attente.map(({ creneauId, titre, n }) => ({ creneauId, titre, rapports: n })) });
  } catch (error) {
    return echec(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const c = await contexte(request, corps.semaine);
    if ('reponse' in c) return c.reponse;
    const attente = await enAttente(c.acteur, c.personneId, c.semaine, natureDe(corps.nature));
    let envoyes = 0;
    let echecs = 0;
    for (const x of attente) {
      const r = await completer(c.acteur, x.colle, x.grille, x.creneauId, c.semaine);
      envoyes += r.envoyes.length;
      echecs += r.echecs.length;
    }
    await tracer({
      sujet: c.acteur.adresse,
      role: c.verdict.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'rapport_de_colle',
      objetId: c.semaine,
      detail: `semaine complétée : ${attente.length} colle(s), ${envoyes} envoyé(s)${echecs ? `, ${echecs} échec(s)` : ''}`
    });
    return NextResponse.json({ colles: attente.length, envoyes, echecs });
  } catch (error) {
    return echec(error);
  }
}
