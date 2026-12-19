import { NextRequest, NextResponse } from 'next/server';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { disposition } from '@/lib/lms/mur-fichiers-route';
import { echec } from '@/lib/lms/reponses';
import { lePdfDuMaroc } from '@/lib/mur/copie-de-files';

type Contexte = { params: Promise<{ noeud: string }> };

/**
 * GET /api/lms/programmes/marocains/:nœud[?telecharger] — **un PDF d'un
 * programme marocain** (0.38.1), à qui entre au mur ; un nœud hors de
 * `Programmes/Maroc/` est introuvable.
 */
export async function GET(request: NextRequest, contexte: Contexte) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const pdf = await lePdfDuMaroc((await contexte.params).noeud);
    if (!pdf) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    return new NextResponse(new Uint8Array(pdf.octets), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': disposition(request.nextUrl.searchParams.has('telecharger') ? 'attachment' : 'inline', pdf.nom),
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=300'
      }
    });
  } catch (error) {
    return echec(error);
  }
}
