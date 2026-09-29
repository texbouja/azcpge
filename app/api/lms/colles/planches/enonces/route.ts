import { NextRequest, NextResponse } from 'next/server';
import { colleurDuCreneau } from '@/lib/lms/planche-route';
import { enoncesEnregistres } from '@/lib/lms/enonces';
import { sourceDesEnonces } from '@/lib/sis/planche';
import { CompositionRefusee, composer } from '@/lib/sis/typst';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/colles/planches/enonces?creneau&semaine&eleve — **les énoncés
 * enregistrés de la planche d'un élève**, composés seuls, en SVG (0.22,
 * lot 7.2) : le colleur les suit pendant qu'il évalue. Au colleur du créneau
 * seul ; sans planche, rien (404).
 */
export async function GET(request: NextRequest) {
  try {
    const p = request.nextUrl.searchParams;
    const creneauId = p.get('creneau') ?? '';
    const c = await colleurDuCreneau(request, creneauId);
    if ('reponse' in c) return c.reponse;
    const lus = await enoncesEnregistres(c.acteur, creneauId, p.get('semaine') ?? '', p.get('eleve') ?? '');
    if (!lus) return NextResponse.json({ error: 'sans_planche' }, { status: 404 });
    if ('refus' in lus) return NextResponse.json({ error: 'composition', detail: lus.detail ?? lus.refus }, { status: 422 });
    try {
      const svg = await composer(sourceDesEnonces(lus.enonces), 'svg', lus.fichiers);
      return new NextResponse(new Uint8Array(svg), { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
    } catch (e) {
      if (!(e instanceof CompositionRefusee)) throw e;
      return NextResponse.json({ error: 'composition', detail: e.detail.split('\n').find((l) => l.startsWith('error:')) ?? e.refus }, { status: 422 });
    }
  } catch (error) {
    return echec(error);
  }
}
