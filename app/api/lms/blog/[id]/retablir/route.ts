import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { lmsArticles } from '@/db/schema';
import { gestesSurLArticle, lireLArticle } from '@/lib/lms/articles';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { leBlogueur } from '@/lib/lms/blog-route';
import { echec } from '@/lib/lms/reponses';
import { tracer } from '@/lib/sis/trace';

type Contexte = { params: Promise<{ id: string }> };

/**
 * POST /api/lms/blog/:id/retablir — **défaire un retrait** (chantier 0.96) :
 * l'article retiré revient, tel qu'il était — publié ou brouillon. Qui
 * pouvait le retirer — son auteur, le superStaff — peut le rétablir.
 */
export async function POST(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const article = await lireLArticle(mur.base, id);
    if (!article?.retireLe || !gestesSurLArticle(await leBlogueur(mur), { ...article, retireLe: null }).retirer) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    await mur.base.update(lmsArticles).set({ retireLe: null }).where(eq(lmsArticles.id, id));
    await tracer({ sujet: mur.lecteur.adresse, role: mur.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'lms_article', objetId: id, detail: 'retabli' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
