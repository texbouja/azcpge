import { NextResponse, type NextRequest } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { echec } from '@/lib/lms/reponses';
import { laVideo } from '@/lib/medias/videos-en-base';

/** Qui lit le LMS ou le Mur lit ses vidéos : le socle n'est pas un relais ouvert vers YouTube. */
async function lue(request: NextRequest, id: string) {
  const parLeLms = await exigerEcran(request, 'lms', 'consulter');
  const verdict = parLeLms.ok ? parLeLms : await exigerEcran(request, 'lms', 'annoncer');
  if (!verdict.ok) return { reponse: verdict.reponse };
  return { video: await laVideo(baseSis(), id) };
}

/** GET /api/medias/videos/:id — **le titre**, et si YouTube laisse l'embarquer (0.67). */
export async function decrireLaVideo(request: NextRequest, id: string) {
  try {
    const l = await lue(request, id);
    if ('reponse' in l) return l.reponse;
    if (!l.video) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    return NextResponse.json({ titre: l.video.titre, integrable: l.video.integrable }, { headers: { 'Cache-Control': 'private, max-age=3600' } });
  } catch (error) {
    return echec(error);
  }
}

/** GET /api/medias/videos/:id/vignette — **la vignette**, servie par le socle (0.67). */
export async function servirLaVignette(request: NextRequest, id: string) {
  try {
    const l = await lue(request, id);
    if ('reponse' in l) return l.reponse;
    if (!l.video?.vignette) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    return new NextResponse(new Uint8Array(l.video.vignette), {
      headers: {
        'Content-Type': l.video.vignetteType ?? 'image/jpeg',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=86400'
      }
    });
  } catch (error) {
    return echec(error);
  }
}
