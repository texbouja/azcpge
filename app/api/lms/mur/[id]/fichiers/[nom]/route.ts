import type { NextRequest } from 'next/server';
import { servirLeFichier } from '@/lib/lms/mur-fichiers-route';

type Contexte = { params: Promise<{ id: string; nom: string }> };

/** GET /api/lms/mur/:id/fichiers/:nom — **un fichier joint** (chantier 0.66) ; `illustration` désigne l'illustration. */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id, nom } = await contexte.params;
  return servirLeFichier(request, 'annonce', id, nom);
}
