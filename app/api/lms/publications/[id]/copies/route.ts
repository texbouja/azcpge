/** GET — **le relevé du correcteur** : ses copies corrigées de la publication (chantier 0.99, lot 5). */
import { NextRequest, NextResponse } from 'next/server';
import { sesCopies } from '@/lib/lms/copies-corrigees';
import { ouvrirLeReleve } from '@/lib/lms/copies-route';
import { echec } from '@/lib/lms/reponses';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const r = await ouvrirLeReleve(request, id);
    if ('reponse' in r) return r.reponse;
    return NextResponse.json({ copies: await sesCopies(r.acteur.base, id, r.correcteur.id) });
  } catch (error) {
    return echec(error);
  }
}
