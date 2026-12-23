/** PATCH `{ question, points }` — **reporter une rectification** ; `points` vide rend la question à la proposition. */
import { NextRequest, NextResponse } from 'next/server';
import { rectifier, sesCopies } from '@/lib/lms/copies-corrigees';
import { ouvrirLeReleve } from '@/lib/lms/copies-route';
import { echec } from '@/lib/lms/reponses';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string; copie: string }> }) {
  const { id, copie } = await params;
  try {
    const r = await ouvrirLeReleve(request, id);
    if ('reponse' in r) return r.reponse;
    const corps = (await request.json().catch(() => ({}))) as { question?: unknown; points?: unknown };
    await rectifier(r.acteur.base, id, r.correcteur.id, copie, corps.question, corps.points ?? null);
    const copies = await sesCopies(r.acteur.base, id, r.correcteur.id, r.acteur.creds);
    return NextResponse.json({ copie: copies.find((c) => c.id === copie) ?? null });
  } catch (error) {
    return echec(error);
  }
}
