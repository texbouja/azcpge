import { NextRequest, NextResponse } from 'next/server';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';
import { lesSujetsDeConcours } from '@/lib/mur/copie-de-files';

/**
 * GET /api/lms/sujets/textes/<nœud> — **le texte d'un sujet**, *Sur site*
 * (chantier 0.64) : son `Sujet.md`, en-tête compris ; seulement celui d'un
 * sujet de la racine.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ noeud: string }> }) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const { noeud } = await params;
    const { matieres, textes } = await lesSujetsDeConcours();
    const sujet = matieres.flatMap((m) => m.sujets).find((s) => s.surSite === noeud);
    const texte = sujet ? textes.get(noeud) : undefined;
    if (!sujet || texte === undefined) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    return NextResponse.json({ fiche: sujet.fiche, texte });
  } catch (error) {
    return echec(error);
  }
}
