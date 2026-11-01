import { NextRequest, NextResponse } from 'next/server';
import { documentDeLArticle, piecesAComposer } from '@/lib/lms/documents-publies';
import { copieDeLArticle } from '@/lib/lms/copie-d-article';
import { gestesSurLArticle, lireLArticle } from '@/lib/lms/articles';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { leBlogueur } from '@/lib/lms/blog-route';
import { sansEntete } from '@/lib/lms/entete';
import { sansSources } from '@/lib/sis/banque';
import { ENCADRES_INTEGRES, encadresPourTypst } from '@/lib/lms/encadres';
import { lireLesEncadres } from '@/lib/lms/encadres-en-base';
import { sourceDuDocument } from '@/lib/sis/planche';
import { CompositionRefusee, composer } from '@/lib/sis/typst';
import { echec } from '@/lib/lms/reponses';
import { piecesPourTypst } from '@/lib/lms/mur-fichiers';
import { lePreambuleDuCentre } from '@/lib/lms/preambule-en-base';

type Contexte = { params: Promise<{ id: string }> };

/**
 * GET /api/lms/blog/:id/pdf — **l'article, composé** (chantier 0.36) : le
 * PDF d'un document des éditeurs (0.32), son titre puis son texte, comme
 * `piecesDuTexte` le prépare : sans en-tête YAML ni source de la banque,
 * les encadrés en titres que cmarker compose. Ses fichiers joints (0.66) se
 * composent à leur place, l'illustration à `![[illustration]]`. Rien ne s'écrit.
 */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const article = await lireLArticle(mur.base, id);
    if (!article || !gestesSurLArticle((await leBlogueur(mur)), article).lire) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    try {
      // Sa copie (0.36.2), ou le document lié d'un article pas encore repris (0.32.15) : un projet entier, dans l'ordre de sa racine.
      const d = article.copie ? await copieDeLArticle(mur.base, article.copie, '') : article.document ? await documentDeLArticle(mur.base, article.auteur, article.document, '') : null;
      if ((article.copie || article.document) && !d) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
      // Une page seule, sans image à côté d'elle : composée comme un texte, ses fichiers joints (0.66) à leur place.
      if (d && (d.projet || d.racine.fichiers.length)) {
        const lu = await piecesAComposer(d.ouvert, d.racine.texte);
        const octets = await composer(sourceDuDocument(article.titre, lu.pieces.length ? lu.pieces : '', await lePreambuleDuCentre(mur.base)), 'pdf', Object.keys(lu.fichiers).length ? lu.fichiers : undefined);
        return new NextResponse(new Uint8Array(octets), {
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(`${article.titre}.pdf`)}`,
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff'
          }
        });
      }
      const types = await lireLesEncadres(mur.base).catch(() => [...ENCADRES_INTEGRES]);
      // Ses fichiers joints et son illustration (0.66), à leur place.
      const { pieces, fichiers } = await piecesPourTypst(mur.base, { genre: 'article', id }, encadresPourTypst(sansSources(sansEntete(d?.racine.texte ?? article.texte)), types));
      const octets = await composer(sourceDuDocument(article.titre, pieces.length ? pieces : '', await lePreambuleDuCentre(mur.base)), 'pdf', Object.keys(fichiers).length ? fichiers : undefined);
      return new NextResponse(new Uint8Array(octets), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(`${article.titre}.pdf`)}`,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff'
        }
      });
    } catch (e) {
      if (!(e instanceof CompositionRefusee)) throw e;
      return NextResponse.json({ error: 'composition' }, { status: 422 });
    }
  } catch (error) {
    return echec(error);
  }
}
