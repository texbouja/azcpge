/**
 * PUT /api/formulaires/[id]/reponse — **répondre** (chantier 0.68) : `{ donnees }`.
 * La réponse se corrige au serveur ; la correction ne revient que si elle est
 * due à ce moment (un quiz « aussitôt »).
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { formulaires } from '@/db/schema';
import { entrer } from '@/lib/formulaires/route';
import { correctionDue, etatDOuverture, repondre } from '@/lib/formulaires/en-base';
import { logger } from '@/lib/logger';

export async function PUT(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const e = await entrer(request);
  if (!e.ok) return e.reponse;
  if (!e.personneId) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
  const { id } = await ctx.params;
  const corps = (await request.json().catch(() => ({}))) as { donnees?: unknown };
  try {
    const maintenant = new Date();
    const issue = await repondre(e.base, id, e.personneId, corps.donnees, maintenant);
    if (!issue.ok) return NextResponse.json({ error: issue.erreur }, { status: issue.erreur === 'introuvable' ? 404 : 409 });
    const [f] = await e.base.select().from(formulaires).where(eq(formulaires.id, id)).limit(1);
    const due = correctionDue(f, etatDOuverture(f, maintenant), true);
    return NextResponse.json({ ok: true, correction: due ? issue.correction : null });
  } catch (error) {
    logger.error('Formulaires : la réponse ne s’est pas écrite', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
