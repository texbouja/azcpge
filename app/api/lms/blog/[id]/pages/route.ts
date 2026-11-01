import { NextRequest, NextResponse } from 'next/server';
import { gestesSurLArticle, lireLArticle } from '@/lib/lms/articles';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { leBlogueur } from '@/lib/lms/blog-route';
import { laSource, lesPages, pagesDeLaCopie } from '@/lib/lms/copie-d-article';
import { cheminDuTitre } from '@/lib/lms/pages-d-article';
import { echec } from '@/lib/lms/reponses';

type Contexte = { params: Promise<{ id: string }> };

/**
 * GET /api/lms/blog/:id/pages — **ce que la modale édite** (chantier
 * 0.36.2) : les documents de sa copie, le principal en tête. Un article pas
 * encore repris : le document lié et son projet, ou son texte. À son auteur.
 */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const a = await lireLArticle(mur.base, id);
    if (!a || !gestesSurLArticle(await leBlogueur(mur), a).modifier) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const source = !a.copie && a.document ? await laSource(mur.base, a.auteur, a.document) : null;
    const pages = a.copie ? await pagesDeLaCopie(mur.base, a.copie) : source ? await lesPages(source) : null;
    return NextResponse.json({ pages: pages ?? [{ chemin: cheminDuTitre(a.titre), texte: a.texte }] }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return echec(error);
  }
}
