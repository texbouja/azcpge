import { NextRequest, NextResponse } from 'next/server';
import { leRecueil } from '@/lib/lms/temoignages';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/temoignages/<année> — **le recueil d'une année** (chantier
 * 0.39) : l'avant-propos et ses contributeurs, puis chaque planche, sa fiche
 * et son texte.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ annee: string }> }) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const { annee } = await params;
    const recueil = leRecueil(annee);
    if (!recueil) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    return NextResponse.json(recueil);
  } catch (error) {
    return echec(error);
  }
}
