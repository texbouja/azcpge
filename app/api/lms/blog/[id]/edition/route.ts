import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { lmsArticles, type EditionDArticle } from '@/db/schema';
import { gestesSurLArticle, lireLArticle } from '@/lib/lms/articles';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { leBlogueur } from '@/lib/lms/blog-route';
import { echec } from '@/lib/lms/reponses';

/**
 * **La version en édition d'un article** (0.36.3) — ce que l'auteur écrit,
 * enregistré de lui-même pendant qu'il écrit, à part de la version publiée ;
 * *Publier* (`PATCH /api/lms/blog/:id`) la recopie et la vide. À qui peut
 * modifier l'article, et à lui seul.
 *
 * GET : la version en édition, ou `null`. PUT : l'enregistrer, incomplète
 * comprise.
 */
type Contexte = { params: Promise<{ id: string }> };
const PAGES_MAX = 60;

async function lEditeur(request: NextRequest, id: string) {
  const mur = await exigerLeMur(request);
  if (!mur.ok) return { reponse: mur.reponse };
  const article = await lireLArticle(mur.base, id);
  const gestes = article ? gestesSurLArticle(await leBlogueur(mur), article) : null;
  if (!article || !gestes?.modifier) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) };
  return { mur, article };
}

export async function GET(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const lu = await lEditeur(request, id);
    if ('reponse' in lu) return lu.reponse;
    return NextResponse.json({ edition: lu.article.edition ?? null }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return echec(error);
  }
}

/** Ce que la fenêtre envoie, borné ; rien d'obligatoire : on écrit, on n'a pas fini. */
function lireLEdition(corps: Record<string, unknown>): EditionDArticle {
  const chaine = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
  const pages = Array.isArray(corps.pages)
    ? corps.pages.slice(0, PAGES_MAX).flatMap((p) => {
        const x = p as { chemin?: unknown; texte?: unknown };
        return typeof x.texte === 'string' ? [{ chemin: chaine(x.chemin, 300), texte: x.texte.slice(0, 200_000) }] : [];
      })
    : [];
  return {
    titre: chaine(corps.titre, 200),
    resume: chaine(corps.resume, 300),
    pages,
    ...(Array.isArray(corps.filieres) ? { filieres: corps.filieres.filter((f): f is string => typeof f === 'string').slice(0, 20) } : {}),
    ...(Array.isArray(corps.annees) ? { annees: corps.annees.filter((n): n is number => Number.isInteger(n)).slice(0, 5) } : {}),
    source: typeof corps.source === 'string' && corps.source ? corps.source.slice(0, 200) : null,
    enregistreeLe: new Date().toISOString()
  };
}

export async function PUT(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const lu = await lEditeur(request, id);
    if ('reponse' in lu) return lu.reponse;
    const edition = lireLEdition((await request.json().catch(() => ({}))) as Record<string, unknown>);
    await lu.mur.base.update(lmsArticles).set({ edition }).where(eq(lmsArticles.id, id));
    return NextResponse.json({ ok: true, enregistreeLe: edition.enregistreeLe });
  } catch (error) {
    return echec(error);
  }
}
