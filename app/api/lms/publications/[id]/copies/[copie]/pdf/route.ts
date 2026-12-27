/** GET — **le PDF d'une copie corrigée**, à tout lecteur du relevé (lot 13), lu avec sa session. */
import { NextRequest, NextResponse } from 'next/server';
import { lireLaCopie } from '@/lib/lms/copies-corrigees';
import { ouvrirLeReleve } from '@/lib/lms/copies-route';
import { echec } from '@/lib/lms/reponses';

export const runtime = 'nodejs';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string; copie: string }> }) {
  const { id, copie } = await params;
  try {
    const r = await ouvrirLeReleve(request, id);
    if ('reponse' in r) return r.reponse;
    const f = await lireLaCopie(r.acteur.base, id, null, r.acteur.creds, copie);
    return new NextResponse(new Uint8Array(f.octets), {
      headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(f.nom)}`, 'Cache-Control': 'no-store' }
    });
  } catch (error) {
    return echec(error);
  }
}
