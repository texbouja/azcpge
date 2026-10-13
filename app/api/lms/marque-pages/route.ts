import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { lmsMarquePages } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { documentLu, pageLue } from '@/lib/lms/marque-pages';
import { echec } from '@/lib/lms/reponses';

/**
 * **Les marque-pages de la liseuse PDF** (chantier 0.37) — ceux de qui
 * demande, sur un document (`piece:<id>`) ; jamais ceux d'un autre. Une page
 * marquée ne dit rien du document : la route ne vérifie pas qu'on le lit.
 *
 * GET ?document= — les pages ; PUT `{ document, page }` — poser ;
 * DELETE ?document=&page= — retirer.
 */
async function lecteur(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  return verdict.ok ? { adresse: verdict.garde.adresse } : { reponse: verdict.reponse };
}

const invalide = () => NextResponse.json({ error: 'invalide' }, { status: 400 });

export async function GET(request: NextRequest) {
  try {
    const qui = await lecteur(request);
    if ('reponse' in qui) return qui.reponse;
    const document = documentLu(request.nextUrl.searchParams.get('document'));
    if (!document) return invalide();
    const lignes = await baseSis()
      .select({ page: lmsMarquePages.page })
      .from(lmsMarquePages)
      .where(and(eq(lmsMarquePages.adresse, qui.adresse), eq(lmsMarquePages.document, document)))
      .orderBy(asc(lmsMarquePages.page));
    return NextResponse.json({ pages: lignes.map((l) => l.page) });
  } catch (error) {
    return echec(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const qui = await lecteur(request);
    if ('reponse' in qui) return qui.reponse;
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const document = documentLu(corps.document);
    const page = pageLue(corps.page);
    if (!document || !page) return invalide();
    await baseSis().insert(lmsMarquePages).values({ adresse: qui.adresse, document, page }).onConflictDoNothing();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const qui = await lecteur(request);
    if ('reponse' in qui) return qui.reponse;
    const p = request.nextUrl.searchParams;
    const document = documentLu(p.get('document'));
    const page = pageLue(p.get('page'));
    if (!document || !page) return invalide();
    await baseSis()
      .delete(lmsMarquePages)
      .where(and(eq(lmsMarquePages.adresse, qui.adresse), eq(lmsMarquePages.document, document), eq(lmsMarquePages.page, page)));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
