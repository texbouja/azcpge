import type { NextRequest } from 'next/server';
import { decrireLaVideo } from '@/lib/medias/videos-route';

type Contexte = { params: Promise<{ id: string }> };

/** GET /api/medias/videos/:id — le titre d'une vidéo, et si elle s'embarque (chantier 0.67). */
export async function GET(request: NextRequest, contexte: Contexte) {
  return decrireLaVideo(request, (await contexte.params).id);
}
