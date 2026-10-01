import { NextRequest } from 'next/server';
import { relayer } from '@/lib/identite/relais-jmap';

/** Le relais JMAP du socle (chantier 0.15) — `lib/identite/relais-jmap.ts`. */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Contexte = { params: Promise<{ chemin?: string[] }> };

async function traiter(request: NextRequest, { params }: Contexte) {
  const { chemin = [] } = await params;
  // Le chemin tel que le navigateur l'a demandé : `/jmap/` garde sa barre finale.
  const brut = request.nextUrl.pathname;
  return relayer(request, brut.startsWith('/jmap') ? brut : `/jmap/${chemin.join('/')}`);
}

export const GET = traiter;
export const POST = traiter;
export const PUT = traiter;
export const PATCH = traiter;
export const DELETE = traiter;
export const HEAD = traiter;
