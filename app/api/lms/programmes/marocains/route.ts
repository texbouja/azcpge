import { NextRequest, NextResponse } from 'next/server';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';
import { niveauEnMots } from '@/lib/lms/programmes-officiels';
import { lesProgrammesDuMaroc } from '@/lib/mur/copie-de-files';

/**
 * GET /api/lms/programmes/marocains — **les programmes marocains** (chantier
 * 0.38.1) : chacun, ses PDF, le compte `lms` où la liseuse les lit, et les
 * valeurs du filtre (matière, niveau). À qui entre au mur.
 */
export async function GET(request: NextRequest) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const { programmes, compte } = await lesProgrammesDuMaroc();
    const valeurs = [
      ...[...new Set(programmes.map((p) => p.matiere))].map((valeur) => ({ critere: 'matiere', valeur })),
      ...[...new Set(programmes.map((p) => niveauEnMots(p.niveau)))].sort().map((valeur) => ({ critere: 'niveau', valeur }))
    ];
    return NextResponse.json({ programmes, compte, valeurs });
  } catch (error) {
    return echec(error);
  }
}
