import { NextRequest, NextResponse } from 'next/server';
import { leDocumentLu } from '@/lib/lms/document-route';
import { fichierDuDocument, laPageDuProjet, projetDuDocument, texteDuDocument } from '@/lib/lms/documents-publies';
import { downloadFileBlob } from '@/lib/wopi/files';
import { echec } from '@/lib/lms/reponses';

type Contexte = { params: Promise<{ id: string; lien: string; nom: string }> };

/** GET …/documents/<lien>/fichiers/<nom> — **une image du document publié** (0.32.5), lue au nom de l'auteur. */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id, lien, nom } = await contexte.params;
  try {
    const c = await leDocumentLu(request, id, lien);
    if ('reponse' in c) return c.reponse;
    // L'image d'une page du projet (0.32.15) : celle du dossier de la page, que le sommaire nomme.
    const demandee = request.nextUrl.searchParams.get('page') ?? '';
    let ouvert = c.ouvert;
    if (demandee) {
      const p = await projetDuDocument(c.ouvert, (await texteDuDocument(c.ouvert)).texte);
      const page = p && laPageDuProjet(c.ouvert, p, demandee);
      if (!page) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
      ouvert = page;
    }
    const n = fichierDuDocument(ouvert, decodeURIComponent(nom));
    if (!n?.blobId) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const r = await downloadFileBlob(ouvert.acteur.creds, ouvert.f.compte, n.blobId, n.name, n.type ?? 'application/octet-stream');
    if (!r.ok) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    return new NextResponse(new Uint8Array(await r.arrayBuffer()), {
      headers: {
        'Content-Type': n.type || 'application/octet-stream',
        // Le blob désigne un contenu fixe : le même nom peut désigner un autre fichier demain.
        'Cache-Control': 'private, max-age=300',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox"
      }
    });
  } catch (error) {
    return echec(error);
  }
}
