import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { lmsArticles } from '@/db/schema';
import { gestesSurLArticle, lireLArticle } from '@/lib/lms/articles';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { leBlogueur } from '@/lib/lms/blog-route';
import { echec } from '@/lib/lms/reponses';
import { tracer } from '@/lib/sis/trace';

type Contexte = { params: Promise<{ id: string }> };

/** PUT / DELETE /api/lms/blog/:id/epingle — **épingler un article publié, le désépingler** : le superStaff (0.36). */
async function epingler(request: NextRequest, contexte: Contexte, oui: boolean) {
  const { id } = await contexte.params;
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const article = await lireLArticle(mur.base, id);
    const gestes = article ? gestesSurLArticle((await leBlogueur(mur)), article) : null;
    if (!gestes?.lire) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    if (!gestes.epingler) return NextResponse.json({ error: 'refuse' }, { status: 403 });
    await mur.base
      .update(lmsArticles)
      .set(oui ? { epingleLe: new Date(), epinglePar: mur.lecteur.adresse } : { epingleLe: null, epinglePar: null })
      .where(eq(lmsArticles.id, id));
    await tracer({ sujet: mur.lecteur.adresse, role: mur.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'lms_article', objetId: id, detail: oui ? 'epingle' : 'desepingle' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}

export const PUT = (request: NextRequest, contexte: Contexte) => epingler(request, contexte, true);
export const DELETE = (request: NextRequest, contexte: Contexte) => epingler(request, contexte, false);
