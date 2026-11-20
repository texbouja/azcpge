import { NextRequest, NextResponse } from 'next/server';
import { leDocumentLu } from '@/lib/lms/document-route';
import { laPageDuProjet, projetDuDocument, texteDuDocument } from '@/lib/lms/documents-publies';
import { echec } from '@/lib/lms/reponses';
import { texteServi } from '@/lib/lms/solutions';

type Contexte = { params: Promise<{ id: string; lien: string }> };

/**
 * GET /api/lms/publications/<id>/documents/<lien> — **un document publié**
 * (0.32.5) : son texte tel qu'il est enregistré, et les noms des fichiers de
 * son dossier. Jamais gardé en cache : il vit. Une racine de projet
 * (0.32.15) rend aussi l'arbre du projet ; `?page=` en lit une page. Sans
 * ses solutions quand la publication les cache (0194).
 */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id, lien } = await contexte.params;
  try {
    const c = await leDocumentLu(request, id, lien);
    if ('reponse' in c) return c.reponse;
    // Un projet en plusieurs pages (0.32.15) : `?page=` en ouvre une, que le sommaire de la racine nomme.
    const demandee = request.nextUrl.searchParams.get('page') ?? '';
    const racine = await texteDuDocument(c.ouvert);
    const p = await projetDuDocument(c.ouvert, racine.texte);
    const page = p ? laPageDuProjet(c.ouvert, p, demandee) : demandee ? null : c.ouvert;
    if (!page) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const { texte, fichiers } = page === c.ouvert ? racine : await texteDuDocument(page);
    return NextResponse.json({ nom: page.nom, texte: texteServi(texte, c.solutions), fichiers, ...(p ? { projet: p.projet, page: demandee, racine: c.ouvert.nom } : {}) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return echec(error);
  }
}
