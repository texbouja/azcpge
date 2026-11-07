import { NextRequest, NextResponse } from 'next/server';
import { notifierLArticle } from '@/lib/notifications/articles';
import { eq } from 'drizzle-orm';
import { lmsArticles } from '@/db/schema';
import { gestesSurLArticle, lireLArticle, lireLEcrit } from '@/lib/lms/articles';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { CopieRefusee, enregistrerAvecSaCopie } from '@/lib/lms/copie-d-article';
import { articleLu, leBlogueur } from '@/lib/lms/blog-route';
import { echec } from '@/lib/lms/reponses';
import { tracer } from '@/lib/sis/trace';
import { lireLePublic, publicsOfferts } from '@/lib/lms/public-d-article';

type Contexte = { params: Promise<{ id: string }> };

/** L'article et le mur, si qui demande le lit ; sinon la réponse à rendre. */
async function lArticle(request: NextRequest, id: string) {
  const mur = await exigerLeMur(request);
  if (!mur.ok) return { reponse: mur.reponse };
  const article = await lireLArticle(mur.base, id);
  const gestes = article ? gestesSurLArticle((await leBlogueur(mur)), article) : null;
  if (!article || !gestes?.lire) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) };
  return { mur, article, gestes };
}

/** GET /api/lms/blog/:id — **l'article ouvert** (chantier 0.36) : sa carte et son texte. */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const lu = await lArticle(request, id);
    if ('reponse' in lu) return lu.reponse;
    // `?page=` : une page du projet lié (0.32.15).
    return NextResponse.json(await articleLu(lu.mur, lu.article, request.nextUrl.searchParams.get('page') ?? ''), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return echec(error);
  }
}

/** PATCH /api/lms/blog/:id — **l'auteur le réécrit** : `{ titre, resume, pages, source?, publier }`, et sa copie (0.36.2). */
export async function PATCH(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const lu = await lArticle(request, id);
    if ('reponse' in lu) return lu.reponse;
    const { mur, article } = lu;
    if (!lu.gestes.modifier) return NextResponse.json({ error: 'refuse' }, { status: 403 });
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const lu0 = lireLEcrit(corps);
    if ('manque' in lu0) return NextResponse.json({ error: `${lu0.manque}_manquant`, champs: [lu0.manque] }, { status: 400 });
    const ecrit = lu0;
    // Repassé en brouillon, il quitte le blog : un retrait, que l'auteur d'un article publié n'a plus (0.36.2).
    if (article.publieLe && !ecrit.publier && !lu.gestes.retirer) return NextResponse.json({ error: 'refuse' }, { status: 403 });
    // Le public, s'il est dit ; sinon celui d'avant (27 oct.).
    const vise = 'filieres' in corps || 'annees' in corps ? lireLePublic(corps, await publicsOfferts(mur.base, mur.anneeCourante)) : undefined;
    const ecrite = await enregistrerAvecSaCopie(mur.base, { ...ecrit, id, auteur: article.auteur, public: vise }, article).catch((e) => {
      if (e instanceof CopieRefusee) return null;
      throw e;
    });
    if (!ecrite) return NextResponse.json({ error: 'document_introuvable', champs: ['texte'] }, { status: 400 });
    // Publiée, la version en édition n'a plus d'objet (0.36.3).
    if (ecrit.publier) await mur.base.update(lmsArticles).set({ edition: null }).where(eq(lmsArticles.id, id));
    // Un brouillon qui paraît : ses élèves sont notifiés, une fois (0.04.8).
    if (ecrit.publier && !article.publieLe)
      await notifierLArticle(mur.base, mur.anneeCourante, { id, titre: ecrit.titre, rubrique: article.rubrique === 'tutoriel' ? 'tutoriel' : 'article', auteur: article.auteur, ...(vise ?? { filieres: article.filieres, annees: article.annees }) });
    await tracer({ sujet: mur.lecteur.adresse, role: mur.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'lms_article', objetId: id, detail: ecrit.publier ? 'modifie' : 'brouillon' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}

/** DELETE /api/lms/blog/:id — **le retirer** : son auteur tant qu'il est brouillon, ou le superStaff (0.36.2). La ligne reste, datée. */
export async function DELETE(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const lu = await lArticle(request, id);
    if ('reponse' in lu) return lu.reponse;
    const { mur } = lu;
    if (!lu.gestes.retirer) return NextResponse.json({ error: 'refuse' }, { status: 403 });
    await mur.base.update(lmsArticles).set({ retireLe: new Date() }).where(eq(lmsArticles.id, id));
    await tracer({ sujet: mur.lecteur.adresse, role: mur.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'lms_article', objetId: id, detail: 'retire' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
