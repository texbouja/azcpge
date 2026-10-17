import { NextRequest, NextResponse } from 'next/server';
import { lesMatieres } from '@/lib/lms/temoignages';
import { lesTemoignages } from '@/lib/mur/copie-de-files';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/temoignages — **les matières des témoignages** (chantier 0.60) :
 * les entrées de la section *Témoignages* ; et les années du recueil (0.39),
 * lues dans Files (0.62).
 * À qui entre au mur : tout le monde.
 */
export async function GET(request: NextRequest) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const { recueils } = await lesTemoignages();
    return NextResponse.json({ annees: recueils.map((r) => r.annee), matieres: lesMatieres(recueils) });
  } catch (error) {
    return echec(error);
  }
}
