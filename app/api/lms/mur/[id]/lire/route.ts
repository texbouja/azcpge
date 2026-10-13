import { NextRequest, NextResponse } from 'next/server';
import { droitsSurLAnnonce, lireLAnnonce } from '@/lib/lms/annonces';
import { exigerLeMur, vuesDesAnnonces } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';

type Contexte = { params: Promise<{ id: string }> };

/**
 * GET /api/lms/mur/:id/lire — **une annonce ouverte** (chantier 0.34.4) :
 * sa carte, telle que le mur la montre à qui la lit. Qui ne la lit pas reçoit
 * 404 ; une annonce retirée ne se lit plus.
 */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const annonce = await lireLAnnonce(mur.base, id);
    if (!annonce || !droitsSurLAnnonce(mur.lecteur, annonce).lire) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const [vue] = await vuesDesAnnonces(mur, mur.lecteur, [annonce]);
    return NextResponse.json(vue);
  } catch (error) {
    return echec(error);
  }
}
