import { NextRequest, NextResponse } from 'next/server';
import { leRecueilDeLaMatiere } from '@/lib/lms/temoignages';
import { lesTemoignages } from '@/lib/mur/copie-de-files';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/temoignages/matieres/<matière> — **les témoignages d'une
 * matière** (chantier 0.60, lot 3) : une section par année (l'avant-propos de
 * son recueil), puis les planches de toutes les années — lues dans Files,
 * leur seule source (0.62) ; et, à qui ouvre les *Éditeurs*, le document de
 * chacune.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ matiere: string }> }) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const { matiere } = await params;
    if (!/^[a-z][a-z0-9_-]{0,40}$/.test(matiere)) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    const { recueils, documents, images, compte } = await lesTemoignages();
    const recueil = leRecueilDeLaMatiere(recueils, matiere);
    if (!recueil) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    // Les figures des années du recueil (0.64) : ce que les planches incluent, lu dans le compte `lms`.
    const figures = Object.fromEntries(recueil.annees.map((a) => [a.annee, images.get(a.annee) ?? []]));
    return NextResponse.json({ ...recueil, documents: mur.garde.session.ecrans.lms?.consulter ? Object.fromEntries(documents) : {}, images: figures, compte });
  } catch (error) {
    return echec(error);
  }
}
