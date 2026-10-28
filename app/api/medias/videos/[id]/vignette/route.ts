import type { NextRequest } from 'next/server';
import { servirLaVignette } from '@/lib/medias/videos-route';

type Contexte = { params: Promise<{ id: string }> };

/** GET /api/medias/videos/:id/vignette — la vignette d'une vidéo, servie par le socle (chantier 0.67). */
export async function GET(request: NextRequest, contexte: Contexte) {
  return servirLaVignette(request, (await contexte.params).id);
}
