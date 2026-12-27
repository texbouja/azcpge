/**
 * - PATCH `{ question, points }` — **reporter une rectification**, sur une
 *   copie dont il est le correcteur ; `points` vide rend la question à la
 *   proposition.
 * - DELETE — **retirer la copie corrigée** (lot 10) : son PDF, son scan, sa
 *   ligne du relevé.
 */
import { NextRequest, NextResponse } from 'next/server';
import { lesCopies, rectifier, retirerLaCopie } from '@/lib/lms/copies-corrigees';
import { ouvrirLeReleve } from '@/lib/lms/copies-route';
import { echec } from '@/lib/lms/reponses';
import { tracer } from '@/lib/sis/trace';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string; copie: string }> }) {
  const { id, copie } = await params;
  try {
    const r = await ouvrirLeReleve(request, id);
    if ('reponse' in r) return r.reponse;
    const corps = (await request.json().catch(() => ({}))) as { question?: unknown; points?: unknown };
    await rectifier(r.acteur.base, id, r.correcteur.id, copie, corps.question, corps.points ?? null);
    const copies = await lesCopies(r.acteur.base, id, r.correcteur.id, r.acteur.creds, true);
    return NextResponse.json({ copie: copies.find((c) => c.id === copie) ?? null });
  } catch (error) {
    return echec(error);
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string; copie: string }> }) {
  const { id, copie } = await params;
  try {
    const r = await ouvrirLeReleve(request, id);
    if ('reponse' in r) return r.reponse;
    if (!r.depot) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    await retirerLaCopie(r.acteur.base, r.depot, r.correcteur.id, copie);
    await tracer({ sujet: r.acteur.adresse, role: r.role, genre: 'ecriture', objet: 'copie_corrigee', objetId: copie, detail: 'retirée' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
