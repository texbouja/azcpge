/**
 * PUT `{ min, max }` — **la fourchette du devoir** (chantier 0.99, lot 13) :
 * la note minimale et la note maximale sur 20 de l'harmonisation, communes
 * à ses correcteurs. Une borne vide s'efface. À qui écrit la publication.
 */
import { NextRequest, NextResponse } from 'next/server';
import { poserLaFourchette } from '@/lib/lms/copies-corrigees';
import { ouvrirLeReleve } from '@/lib/lms/copies-route';
import { echec } from '@/lib/lms/reponses';
import { tracer } from '@/lib/sis/trace';

export const runtime = 'nodejs';

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const r = await ouvrirLeReleve(request, id);
    if ('reponse' in r) return r.reponse;
    if (!r.ecrire) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const corps = (await request.json().catch(() => ({}))) as { min?: unknown; max?: unknown };
    const fourchette = await poserLaFourchette(r.acteur.base, id, r.correcteur.id, corps);
    await tracer({ sujet: r.acteur.adresse, role: r.role, genre: 'ecriture', objet: 'fourchette_des_copies', objetId: id, detail: `${fourchette.min ?? '—'} – ${fourchette.max ?? '—'}` });
    return NextResponse.json({ fourchette });
  } catch (error) {
    return echec(error);
  }
}
