/**
 * GET — **le PDF d'une copie corrigée** : son correcteur, la direction, et
 * l'élève — la sienne, livrée, le DS rendu. Gardé par `notes` : l'élève n'a
 * pas l'écran *Corrections*, mais il lit ses notes.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLaCopie, peutLire } from '@/lib/sis/corrections';
import { refusDesCorrections } from '@/lib/sis/corrections-reponses';

export const runtime = 'nodejs';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'notes', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const { id } = await params;
  try {
    const base = baseSis();
    if (!(await peutLire(base, verdict.garde, id))) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    const f = await lireLaCopie(base, id);
    return new NextResponse(new Uint8Array(f.octets), {
      headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(f.nom)}`, 'Cache-Control': 'no-store' }
    });
  } catch (error) {
    return refusDesCorrections(error);
  }
}
