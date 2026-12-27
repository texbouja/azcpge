/**
 * - DELETE — **retirer un scan déposé**, tant qu'il n'est pas corrigé : de
 *   `Copies`, et de la liste.
 * - PATCH `{ remplacer: true }` — **un doublon remplace la copie** qu'il
 *   double (lot 16) : la tâche pose la correction déjà faite.
 */
import { NextRequest, NextResponse } from 'next/server';
import { remplacerParLeDoublon, retirerLeDepot } from '@/lib/lms/copies-corrigees';
import { ouvrirLeReleve } from '@/lib/lms/copies-route';
import { echec } from '@/lib/lms/reponses';
import { tracer } from '@/lib/sis/trace';

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string; depot: string }> }) {
  const { id, depot } = await params;
  try {
    const r = await ouvrirLeReleve(request, id);
    if ('reponse' in r) return r.reponse;
    if (!r.depot) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    await retirerLeDepot(r.acteur.base, r.depot, r.correcteur.id, depot);
    await tracer({ sujet: r.acteur.adresse, role: r.role, genre: 'ecriture', objet: 'copie_deposee', objetId: depot, detail: 'retirée' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string; depot: string }> }) {
  const { id, depot } = await params;
  try {
    const r = await ouvrirLeReleve(request, id);
    if ('reponse' in r) return r.reponse;
    if (!r.depot) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const corps = (await request.json().catch(() => ({}))) as { remplacer?: unknown };
    if (corps.remplacer !== true) return NextResponse.json({ error: 'Requête invalide' }, { status: 400 });
    await remplacerParLeDoublon(r.acteur.base, r.depot, r.correcteur.id, depot);
    await tracer({ sujet: r.acteur.adresse, role: r.role, genre: 'ecriture', objet: 'copie_deposee', objetId: depot, detail: 'remplace la copie qu’il double' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
