import { NextRequest, NextResponse } from 'next/server';
import { lesProgrammesOfficiels, niveauEnMots } from '@/lib/lms/programmes-officiels';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/programmes/officiels — **les programmes officiels** (chantier
 * 0.38) : la fiche de chacun, et les valeurs du filtre (filière, matière,
 * niveau). À qui entre au mur : tout le monde.
 */
export async function GET(request: NextRequest) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const programmes = lesProgrammesOfficiels().map((p) => p.fiche);
    const valeurs = [
      ...[...new Set(programmes.map((p) => p.filiere))].map((valeur) => ({ critere: 'filiere', valeur })),
      ...[...new Set(programmes.map((p) => p.matiere))].map((valeur) => ({ critere: 'matiere', valeur })),
      ...[...new Set(programmes.map((p) => niveauEnMots(p.niveau)))].sort().map((valeur) => ({ critere: 'niveau', valeur }))
    ];
    return NextResponse.json({ programmes, valeurs });
  } catch (error) {
    return echec(error);
  }
}
