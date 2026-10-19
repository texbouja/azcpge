import { NextRequest, NextResponse } from 'next/server';
import { leDocumentLu } from '@/lib/lms/document-route';
import { piecesDuDocument } from '@/lib/lms/contenu';
import { texteDuDocument } from '@/lib/lms/documents-publies';
import { sourceDuDocument } from '@/lib/sis/planche';
import { CompositionRefusee, composer } from '@/lib/sis/typst';
import { echec } from '@/lib/lms/reponses';
import { lePreambuleDuCentre } from '@/lib/lms/preambule-en-base';

type Contexte = { params: Promise<{ id: string; lien: string }> };

/**
 * GET …/documents/<lien>/pdf — **le document publié, composé** (0.32.5) :
 * ce qui est enregistré à cet instant, avec les images de son dossier et les
 * planches de la banque de l'auteur. Rien ne s'écrit.
 */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id, lien } = await contexte.params;
  try {
    const c = await leDocumentLu(request, id, lien);
    if ('reponse' in c) return c.reponse;
    const { acteur, f, parentId, nom } = c.ouvert;
    const { texte } = await texteDuDocument(c.ouvert);
    const lu = await piecesDuDocument(acteur, f, parentId, texte);
    const titre = nom.replace(/\.md$/i, '');
    try {
      const octets = await composer(sourceDuDocument(titre, lu?.pieces ?? '', await lePreambuleDuCentre()), 'pdf', lu && Object.keys(lu.fichiers).length ? lu.fichiers : undefined);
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
