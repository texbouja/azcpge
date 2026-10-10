import { NextRequest, NextResponse } from 'next/server';
import { leDocumentLu } from '@/lib/lms/document-route';
import { texteDuDocument } from '@/lib/lms/documents-publies';
import { echec } from '@/lib/lms/reponses';

type Contexte = { params: Promise<{ id: string; lien: string }> };

/**
 * GET /api/lms/publications/<id>/documents/<lien> — **un document publié**
 * (0.32.5) : son texte tel qu'il est enregistré, et les noms des fichiers de
 * son dossier. Jamais gardé en cache : il vit.
 */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id, lien } = await contexte.params;
  try {
    const c = await leDocumentLu(request, id, lien);
    if ('reponse' in c) return c.reponse;
    const { texte, fichiers } = await texteDuDocument(c.ouvert);
    return NextResponse.json({ nom: c.ouvert.nom, texte, fichiers }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return echec(error);
  }
}
