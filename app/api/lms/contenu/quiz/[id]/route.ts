import { NextRequest, NextResponse } from 'next/server';
import { enregistrerLeQuiz, estASoi, leQuiz, lesFiles, lireLeTexte } from '@/lib/lms/contenu';
import { leCreateur, refusDuContenu } from '@/lib/lms/contenu-route';
import { echec } from '@/lib/lms/reponses';
import { OCTETS_MAX } from '@/lib/formulaires/import';
import { actualiserLesQuiz, quizPubliesDuFichier } from '@/lib/lms/quiz-publie';

/**
 * GET / PUT /api/lms/contenu/quiz/<id> — **un quiz** (0.68.4) : son texte ;
 * l'enregistrer. Un fichier qu'une publication porte doit rester lisible :
 * le quiz publié le suit, une nouvelle version si des copies sont rendues.
 */
type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const c = await leCreateur(request);
    if ('reponse' in c) return c.reponse;
    const f = await lesFiles(c.acteur);
    const q = leQuiz(f, id);
    return NextResponse.json({
      ...q,
      ecriture: estASoi(f, id),
      texte: await lireLeTexte(c.acteur, f, id),
      publie: estASoi(f, id) ? (await quizPubliesDuFichier(c.acteur.base, c.acteur.adresse, id)).length > 0 : false
    });
  } catch (error) {
    return refusDuContenu(error) ?? echec(error);
  }
}

export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    if (typeof corps.texte !== 'string' || corps.texte.length > OCTETS_MAX) return NextResponse.json({ error: 'texte_invalide' }, { status: 400 });
    const c = await leCreateur(request);
    if ('reponse' in c) return c.reponse;
    const f = await lesFiles(c.acteur);
    leQuiz(f, id);
    // Publié, il se vérifie avant d'être écrit : le fichier et le quiz des élèves ne divergent pas.
    const publies = await quizPubliesDuFichier(c.acteur.base, c.acteur.adresse, id);
    if (publies.length) {
      const verdict = await actualiserLesQuiz(c.acteur.base, { auteur: c.acteur.adresse, document: id, texte: corps.texte, fuseau: c.acteur.fuseau, verifierSeulement: true });
      if (!verdict.ok) return NextResponse.json({ error: 'quiz_illisible', erreurs: verdict.erreurs }, { status: 422 });
    }
    await enregistrerLeQuiz(c.acteur, f, id, corps.texte);
    const r = publies.length ? await actualiserLesQuiz(c.acteur.base, { auteur: c.acteur.adresse, document: id, texte: corps.texte, fuseau: c.acteur.fuseau }) : { ok: true as const, quiz: [] };
    return NextResponse.json({ ok: true, publies: r.ok ? r.quiz.length : 0 });
  } catch (error) {
    return refusDuContenu(error) ?? echec(error);
  }
}
