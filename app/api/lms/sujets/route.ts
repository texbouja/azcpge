import { NextRequest, NextResponse } from 'next/server';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';
import { lesSujetsDeConcours } from '@/lib/mur/copie-de-files';

/**
 * GET /api/lms/sujets — **les matières des sujets de concours** (chantier
 * 0.64) : les entrées de leur section, lues dans Files. À qui entre au mur.
 */
export async function GET(request: NextRequest) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const { matieres } = await lesSujetsDeConcours();
    return NextResponse.json({ matieres: matieres.map((m) => ({ id: m.id, nom: m.nom })) });
  } catch (error) {
    return echec(error);
  }
}
