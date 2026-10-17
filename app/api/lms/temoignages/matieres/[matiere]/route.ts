import { NextRequest, NextResponse } from 'next/server';
import { leRecueilDeLaMatiere } from '@/lib/lms/temoignages';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/temoignages/matieres/<matière> — **les témoignages d'une
 * matière** (chantier 0.60, lot 3) : une section par année (l'avant-propos de
 * son recueil), puis les planches de toutes les années.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ matiere: string }> }) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const { matiere } = await params;
    const recueil = /^[a-z][a-z0-9_-]{0,40}$/.test(matiere) ? leRecueilDeLaMatiere(matiere) : null;
    if (!recueil) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    return NextResponse.json(recueil);
  } catch (error) {
    return echec(error);
  }
}
