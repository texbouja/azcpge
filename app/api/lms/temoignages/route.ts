import { NextRequest, NextResponse } from 'next/server';
import { lesAnnees } from '@/lib/lms/temoignages';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/temoignages — **les années du recueil** (chantier 0.39), la
 * plus récente en tête : les entrées de la section *Témoignages*. À qui entre
 * au mur : tout le monde.
 */
export async function GET(request: NextRequest) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    return NextResponse.json({ annees: lesAnnees() });
  } catch (error) {
    return echec(error);
  }
}
