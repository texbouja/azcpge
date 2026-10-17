import { NextRequest, NextResponse } from 'next/server';
import { lesAnnees, lesMatieres } from '@/lib/lms/temoignages';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/temoignages — **les matières des témoignages** (chantier 0.60) :
 * les entrées de la section *Témoignages* ; et les années du recueil (0.39).
 * À qui entre au mur : tout le monde.
 */
export async function GET(request: NextRequest) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    return NextResponse.json({ annees: lesAnnees(), matieres: lesMatieres() });
  } catch (error) {
    return echec(error);
  }
}
