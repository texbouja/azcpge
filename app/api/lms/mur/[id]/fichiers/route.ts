import type { NextRequest } from 'next/server';
import { changerLesFichiers, listerLesFichiers } from '@/lib/lms/mur-fichiers-route';

type Contexte = { params: Promise<{ id: string }> };

/** GET, POST /api/lms/mur/:id/fichiers — **les fichiers d'une annonce** (chantier 0.66) : la liste ; le dépôt, le retrait, l'illustration. */
export async function GET(request: NextRequest, contexte: Contexte) {
  return listerLesFichiers(request, 'annonce', (await contexte.params).id);
}

export async function POST(request: NextRequest, contexte: Contexte) {
  return changerLesFichiers(request, 'annonce', (await contexte.params).id);
}
