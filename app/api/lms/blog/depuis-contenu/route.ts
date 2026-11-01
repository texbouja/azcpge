import { NextRequest, NextResponse } from 'next/server';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { laSource, lesPages } from '@/lib/lms/copie-d-article';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/blog/depuis-contenu?document=<id> — **un document du Contenu,
 * à éditer dans l'article** (chantier 0.36.2) : lui, et les pages que son
 * sommaire nomme, dans l'ordre. Lu dans les Files de qui écrit.
 */
export async function GET(request: NextRequest) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    if (!mur.garde.peut('lms', 'bloguer')) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const document = request.nextUrl.searchParams.get('document') ?? '';
    const source = document ? await laSource(mur.base, mur.lecteur.adresse, document) : null;
    if (!source) return NextResponse.json({ error: 'document_introuvable' }, { status: 404 });
    return NextResponse.json({ pages: await lesPages(source) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return echec(error);
  }
}
