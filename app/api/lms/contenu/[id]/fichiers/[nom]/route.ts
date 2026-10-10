import { NextRequest, NextResponse } from 'next/server';
import { imagesDuDossier, leDocument, lesFiles } from '@/lib/lms/contenu';
import { leCreateur, refusDuContenu } from '@/lib/lms/contenu-route';
import { downloadFileBlob } from '@/lib/wopi/files';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/contenu/<id>/fichiers/<nom> — **une image du dossier d'un
 * document** (0.32.5), pour la visionneuse de l'éditeur : lue par le socle,
 * au nom de qui écrit, comme le PDF — et non par le client du navigateur.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string; nom: string }> }) {
  try {
    const { id, nom } = await params;
    const c = await leCreateur(request);
    if ('reponse' in c) return c.reponse;
    const f = await lesFiles(c.acteur);
    const d = leDocument(f, id);
    const n = imagesDuDossier(f, d.parentId).find((x) => x.name === decodeURIComponent(nom));
    if (!n?.blobId) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    const r = await downloadFileBlob(c.acteur.creds, f.compte, n.blobId, n.name, n.type ?? 'application/octet-stream');
    if (!r.ok) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    return new NextResponse(new Uint8Array(await r.arrayBuffer()), {
      headers: { 'Content-Type': n.type || 'application/octet-stream', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" }
    });
  } catch (error) {
    return refusDuContenu(error) ?? echec(error);
  }
}
