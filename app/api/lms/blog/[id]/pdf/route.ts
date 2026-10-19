import { NextRequest, NextResponse } from 'next/server';
import { gestesSurLArticle, lireLArticle } from '@/lib/lms/articles';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { blogueurDe } from '@/lib/lms/blog-route';
import { sansEntete } from '@/lib/lms/entete';
import { sansSources } from '@/lib/sis/banque';
import { ENCADRES_INTEGRES, encadresPourTypst } from '@/lib/lms/encadres';
import { lireLesEncadres } from '@/lib/lms/encadres-en-base';
import { sourceDuDocument } from '@/lib/sis/planche';
import { CompositionRefusee, composer } from '@/lib/sis/typst';
import { echec } from '@/lib/lms/reponses';
import { lePreambuleDuCentre } from '@/lib/lms/preambule-en-base';

type Contexte = { params: Promise<{ id: string }> };

/**
 * GET /api/lms/blog/:id/pdf — **l'article, composé** (chantier 0.36) : le
 * PDF d'un document des éditeurs (0.32), son titre puis son texte, comme
 * `piecesDuTexte` le prépare : sans en-tête YAML ni source de la banque,
 * les encadrés en titres que cmarker compose. Un article n'a pas de dépôt :
 * une inclusion se lit par son nom. Rien ne s'écrit.
 */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const article = await lireLArticle(mur.base, id);
    if (!article || !gestesSurLArticle(blogueurDe(mur), article).lire) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    try {
      const types = await lireLesEncadres(mur.base).catch(() => [...ENCADRES_INTEGRES]);
      const octets = await composer(sourceDuDocument(article.titre, encadresPourTypst(sansSources(sansEntete(article.texte)), types), await lePreambuleDuCentre(mur.base)), 'pdf');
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
