import { NextRequest, NextResponse } from 'next/server';
import { lireLeFlux } from '@/lib/lms/annonces';
import { exigerLeMur, vuesDesAnnonces } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';

const PAGE = 20;

/**
 * GET /api/lms/mur?depuis=<rang> — **le Flux** (chantier 0.34, lot 2) : les
 * annonces de l'année que qui demande peut lire, la plus récente en tête,
 * vingt par page. `suite` : le rang de la page d'après.
 */
export async function GET(request: NextRequest) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const depuis = Math.max(0, Number.parseInt(request.nextUrl.searchParams.get('depuis') ?? '0', 10) || 0);
    const annonces = await lireLeFlux(mur.base, mur.lecteur, mur.anneeCourante, depuis, PAGE);
    return NextResponse.json({
      annonces: await vuesDesAnnonces(mur, mur.lecteur, annonces),
      suite: annonces.length === PAGE ? depuis + PAGE : null,
      annoncer: mur.annoncer
    });
  } catch (error) {
    return echec(error);
  }
}
