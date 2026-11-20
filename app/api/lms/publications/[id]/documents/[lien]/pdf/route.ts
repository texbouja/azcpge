import { NextRequest, NextResponse } from 'next/server';
import { leDocumentLu } from '@/lib/lms/document-route';
import { piecesAComposer, texteDuDocument } from '@/lib/lms/documents-publies';
import { sourceDuDocument } from '@/lib/sis/planche';
import { CompositionRefusee, composer } from '@/lib/sis/typst';
import { echec } from '@/lib/lms/reponses';
import { texteServi } from '@/lib/lms/solutions';
import { lePreambuleDuCentre } from '@/lib/lms/preambule-en-base';

type Contexte = { params: Promise<{ id: string; lien: string }> };

/**
 * GET …/documents/<lien>/pdf — **le document publié, composé** (0.32.5) :
 * ce qui est enregistré à cet instant, avec les images de son dossier et les
 * planches de la banque de l'auteur. Rien ne s'écrit. Un projet (0.32.15) :
 * toutes ses pages, dans l'ordre de la racine. Sans ses solutions quand la
 * publication les cache (0194).
 */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id, lien } = await contexte.params;
  try {
    const c = await leDocumentLu(request, id, lien);
    if ('reponse' in c) return c.reponse;
    const { texte } = await texteDuDocument(c.ouvert);
    const { pieces, fichiers } = await piecesAComposer(c.ouvert, texte, (t) => texteServi(t, c.solutions));
    const titre = c.ouvert.nom.replace(/\.md$/i, '');
    try {
      const octets = await composer(sourceDuDocument(titre, pieces, await lePreambuleDuCentre()), 'pdf', Object.keys(fichiers).length ? fichiers : undefined);
      return new NextResponse(new Uint8Array(octets), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(`${titre}.pdf`)}`,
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
