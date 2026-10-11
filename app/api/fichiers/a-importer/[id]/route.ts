import { NextRequest, NextResponse } from 'next/server';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { comptePersonnel } from '@/lib/sis/quota';
import { lireNoeuds } from '@/lib/lms/fichiers';
import { reel } from '@/lib/files/montres';
import { formatDe, FORMATS_D_IMPORT, TAILLE_MAX } from '@/lib/files/a-importer';
import { downloadFileBlob } from '@/lib/wopi/files';
import { logger } from '@/lib/logger';

type Contexte = { params: Promise<{ id: string }> };

/**
 * GET /api/fichiers/a-importer/:id — **le contenu d'un fichier à importer**
 * (0.13.3) : `nœud`, ou `compte:nœud` pour un fichier partagé. Le nœud se
 * relit avec les droits de qui demande — Stalwart tranche ce qu'il peut
 * lire ; un format qui n'est pas d'import, ou plus de 20 Mo, est refusé.
 * Le fichier n'est ni copié ni déplacé : ses octets partent au navigateur,
 * qui l'importe comme un fichier du poste.
 */
export async function GET(request: NextRequest, contexte: Contexte) {
  const creds = await getStalwartCredentials(request);
  if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  const { id: brut } = await contexte.params;
  try {
    const sien = await comptePersonnel(creds);
    if (!sien) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    const { compte, id } = reel({ compte: sien }, decodeURIComponent(brut));
    const [noeud] = await lireNoeuds(creds, compte, [id]);
    if (!noeud?.blobId) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    if (!(FORMATS_D_IMPORT as readonly string[]).includes(formatDe(noeud.name))) {
      return NextResponse.json({ error: 'format_refuse' }, { status: 415 });
    }
    if ((noeud.size ?? 0) > TAILLE_MAX) return NextResponse.json({ error: 'trop_lourd', tailleMax: TAILLE_MAX }, { status: 413 });

    const r = await downloadFileBlob(creds, compte, noeud.blobId, noeud.name, noeud.type ?? 'application/octet-stream');
    if (!r.ok || !r.body) return NextResponse.json({ error: 'indisponible' }, { status: 502 });
    return new NextResponse(r.body, {
      headers: {
        'Content-Type': noeud.type || 'application/octet-stream',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(noeud.name)}`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    logger.error('Fichiers : un fichier à importer ne se lit pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
