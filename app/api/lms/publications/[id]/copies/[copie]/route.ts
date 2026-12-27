/**
 * - PATCH `{ questions }` ou `{ note }` — **enregistrer une copie** (lot 15) :
 *   ses points par question (vide : la proposition revient), ou la note
 *   globale d'une note saisie. À tout professeur qui écrit la publication ;
 *   le changement s'inscrit au journal des modifications.
 * - DELETE — **retirer la copie corrigée** (lot 10) : son PDF, son scan, sa
 *   ligne du relevé.
 */
import { NextRequest, NextResponse } from 'next/server';
import { lesCopies, modifierLaCopie, retirerLaCopie } from '@/lib/lms/copies-corrigees';
import { ouvrirLeReleve } from '@/lib/lms/copies-route';
import { echec } from '@/lib/lms/reponses';
import { tracer } from '@/lib/sis/trace';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string; copie: string }> }) {
  const { id, copie } = await params;
  try {
    const r = await ouvrirLeReleve(request, id);
    if ('reponse' in r) return r.reponse;
    if (!r.ecrire) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const corps = (await request.json().catch(() => ({}))) as { questions?: unknown; note?: unknown };
    await modifierLaCopie(r.acteur.base, id, r.correcteur.id, copie, corps);
    const copies = await lesCopies(r.acteur.base, id, r.correcteur.id, r.acteur.creds);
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
