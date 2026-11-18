import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { tracer } from '@/lib/sis/trace';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { coursEnseignes } from '@/lib/lms/cours';
import { cleDuCours, coursOuvertsAuxQuiz, ouvrirAuxQuiz } from '@/lib/lms/quiz-cours';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/quiz-cours — les cours que le professeur enseigne cette
 * année, et s'ils sont ouverts aux quiz ;
 * PUT /api/lms/quiz-cours { classeId, matiereId, ouvert } — il en ouvre ou en
 * referme un (0.68.2). Un cours qu'il n'enseigne pas : 404.
 */
async function contexte(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'publier');
  if (!verdict.ok) return { reponse: verdict.reponse } as const;
  const base = baseSis();
  const personneId = await personneParAdresse(base, verdict.garde.adresse);
  if (!personneId) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;
  const configuration = await lireLaConfiguration(base);
  const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));
  const cours = (await coursEnseignes(base, personneId)).filter((c) => c.annee === annee);
  return { verdict, base, annee, cours } as const;
}

async function lecture(base: ReturnType<typeof baseSis>, annee: string, cours: Awaited<ReturnType<typeof coursEnseignes>>) {
  const ouverts = new Set(await coursOuvertsAuxQuiz(base, annee));
  return { cours: cours.map((c) => ({ classeId: c.classeId, classe: c.classe, matiereId: c.matiereId, matiere: c.matiere, ouvert: ouverts.has(cleDuCours(c)) })) };
}

export async function GET(request: NextRequest) {
  try {
    const c = await contexte(request);
    if ('reponse' in c) return c.reponse;
    return NextResponse.json(await lecture(c.base, c.annee, c.cours));
  } catch (error) {
    return echec(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const c = await contexte(request);
    if ('reponse' in c) return c.reponse;
    const corps = (await request.json().catch(() => ({}))) as { classeId?: unknown; matiereId?: unknown; ouvert?: unknown };
    const cours = c.cours.find((x) => x.classeId === corps.classeId && x.matiereId === corps.matiereId);
    if (!cours || typeof corps.ouvert !== 'boolean') return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    await ouvrirAuxQuiz(c.base, { annee: c.annee, classeId: cours.classeId, matiereId: cours.matiereId }, corps.ouvert, c.verdict.garde.adresse);
    await tracer({ sujet: c.verdict.garde.adresse, role: c.verdict.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'quiz_cours', objetId: cleDuCours(cours), detail: `${cours.classe} · ${cours.matiere} ${corps.ouvert ? 'ouvert' : 'fermé'} aux quiz` });
    return NextResponse.json(await lecture(c.base, c.annee, c.cours));
  } catch (error) {
    return echec(error);
  }
}
