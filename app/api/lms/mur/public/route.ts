import { NextRequest, NextResponse } from 'next/server';
import { exigerLeMur, publicPossible } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';

/** GET /api/lms/mur/public — ce que la modale de *Nouvelle annonce* propose (0.34, lot 3). */
export async function GET(request: NextRequest) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    if (!mur.annoncer) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    return NextResponse.json(await publicPossible(mur.base, mur.anneeCourante));
  } catch (error) {
    return echec(error);
  }
}
