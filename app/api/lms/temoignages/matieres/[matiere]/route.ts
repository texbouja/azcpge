import { NextRequest, NextResponse } from 'next/server';
import { avecLaCopie, leRecueilDeLaMatiere } from '@/lib/lms/temoignages';
import { laCopie } from '@/lib/mur/copie-de-files';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/temoignages/matieres/<matière> — **les témoignages d'une
 * matière** (chantier 0.60, lot 3) : une section par année (l'avant-propos de
 * son recueil), puis les planches de toutes les années — telles que Files
 * les porte (0.61) ; et, à qui ouvre les *Éditeurs*, le document de chacune.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ matiere: string }> }) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const { matiere } = await params;
    const recueil = /^[a-z][a-z0-9_-]{0,40}$/.test(matiere) ? leRecueilDeLaMatiere(matiere) : null;
    if (!recueil) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    const copie = await laCopie('temoignage');
    const documents = mur.garde.session.ecrans.lms?.consulter ? Object.fromEntries(copie.documents) : {};
    return NextResponse.json({ ...avecLaCopie(recueil, copie.textes), documents });
  } catch (error) {
    return echec(error);
  }
}
