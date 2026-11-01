import { NextRequest, NextResponse } from 'next/server';
import { gestesSurLArticle, lireLArticle } from '@/lib/lms/articles';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { leBlogueur } from '@/lib/lms/blog-route';
import { documentDeLArticle, fichierDuDocument } from '@/lib/lms/documents-publies';
import { copieDeLArticle } from '@/lib/lms/copie-d-article';
import { downloadFileBlob } from '@/lib/wopi/files';
import { echec } from '@/lib/lms/reponses';

type Contexte = { params: Promise<{ id: string; nom: string }> };

/**
 * GET /api/lms/blog/:id/document/:nom?page= — **une image de l'article**
 * (0.32.15, lot 5 ; copie 0.36.2) : celle du dossier de la page lue, que le
 * sommaire de la racine nomme, pour qui lit l'article.
 */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id, nom } = await contexte.params;
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const article = await lireLArticle(mur.base, id);
    if (!(article?.copie || article?.document) || !gestesSurLArticle(await leBlogueur(mur), article).lire) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const page = request.nextUrl.searchParams.get('page') ?? '';
    // Sa copie (0.36.2), ou le document lié d'un article pas encore repris.
    const d = article.copie ? await copieDeLArticle(mur.base, article.copie, page) : await documentDeLArticle(mur.base, article.auteur, article.document!, page);
    const n = d && fichierDuDocument(d.page, decodeURIComponent(nom));
    if (!d || !n?.blobId) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const r = await downloadFileBlob(d.page.acteur.creds, d.page.f.compte, n.blobId, n.name, n.type ?? 'application/octet-stream');
    if (!r.ok) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    return new NextResponse(new Uint8Array(await r.arrayBuffer()), {
      headers: {
        'Content-Type': n.type || 'application/octet-stream',
        'Cache-Control': 'private, max-age=300',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox"
      }
    });
  } catch (error) {
    return echec(error);
  }
}
