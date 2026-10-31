import { NextRequest, NextResponse } from 'next/server';
import { gestesSurLArticle, lireLArticle } from '@/lib/lms/articles';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { leBlogueur } from '@/lib/lms/blog-route';
import { documentDeLArticle, fichierDuDocument } from '@/lib/lms/documents-publies';
import { downloadFileBlob } from '@/lib/wopi/files';
import { echec } from '@/lib/lms/reponses';

type Contexte = { params: Promise<{ id: string; nom: string }> };

/**
 * GET /api/lms/blog/:id/document/:nom?page= — **une image du document lié**
 * (0.32.15, lot 5) : celle du dossier de la page lue, que le sommaire de la
 * racine nomme, lue au nom de l'auteur, pour qui lit l'article.
 */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id, nom } = await contexte.params;
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const article = await lireLArticle(mur.base, id);
    if (!article?.document || !gestesSurLArticle(await leBlogueur(mur), article).lire) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const d = await documentDeLArticle(mur.base, article.auteur, article.document, request.nextUrl.searchParams.get('page') ?? '');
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
