import { NextRequest, NextResponse } from 'next/server';
import { creerLeQuiz, lesFiles, quizDe } from '@/lib/lms/contenu';
import { leCreateur, refusDuContenu } from '@/lib/lms/contenu-route';
import { echec } from '@/lib/lms/reponses';
import { OCTETS_MAX } from '@/lib/formulaires/import';

/**
 * GET / POST /api/lms/contenu/quiz — **les quiz de qui demande** (0.68.4) :
 * les `.quiz.json` que *Files* lui montre. Le POST en crée un dans
 * `Contenu/Quiz/`, son texte au format `azcpge.formulaire` — vérifié à la
 * publication, pas avant : un quiz s'écrit en plusieurs fois.
 */
export async function GET(request: NextRequest) {
  try {
    const c = await leCreateur(request);
    if ('reponse' in c) return c.reponse;
    return NextResponse.json({ quiz: quizDe(await lesFiles(c.acteur)) });
  } catch (error) {
    return refusDuContenu(error) ?? echec(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const nom = typeof corps.nom === 'string' ? corps.nom.slice(0, 120) : '';
    const texte = typeof corps.texte === 'string' ? corps.texte : '';
    if (texte.length > OCTETS_MAX) return NextResponse.json({ error: 'trop_long' }, { status: 400 });
    const c = await leCreateur(request);
    if ('reponse' in c) return c.reponse;
    return NextResponse.json(await creerLeQuiz(c.acteur, await lesFiles(c.acteur), nom, texte));
  } catch (error) {
    return refusDuContenu(error) ?? echec(error);
  }
}
