import { NextRequest, NextResponse } from 'next/server';
import { identiteDuSocle } from '@/lib/identite/mode';
import { estDeDemonstration } from '@/lib/identite/voir-comme';
import { getClientIP } from '@/lib/admin/session';
import { envoiAUmami, lireVisite } from '@/lib/audimat/collecte';
import { logger } from '@/lib/logger';

/** L'hôte que le navigateur a demandé : nginx le transmet, le conteneur ne le connaît pas. */
const hoteDe = (request: NextRequest) =>
  (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? 'az.mpstar.ma').split(',')[0].trim().replace(/:\d+$/, '');

/**
 * POST /api/audimat/vue — un écran ouvert (chantier 0.80, lot 3).
 *
 * **Compter ne fait jamais échouer l'écran** : la réponse est toujours 204,
 * et un audimat muet se journalise. Ne se comptent ni le « voir comme »,
 * qui compterait la personne regardée, ni la démonstration.
 */
export async function POST(request: NextRequest) {
  const url = process.env.AUDIMAT_URL;
  const site = process.env.AUDIMAT_SITE;
  if (!url || !site || !identiteDuSocle()) return new NextResponse(null, { status: 204 });

  try {
    const visite = lireVisite(await request.json().catch(() => null));
    if (!visite) return new NextResponse(null, { status: 204 });

    const { identite } = await import('@/lib/identite/auth');
    const session = await identite().api.getSession({ headers: request.headers }).catch(() => null);
    if (!session) return new NextResponse(null, { status: 204 });
    const assiste = (session.session as { impersonatedBy?: string | null }).impersonatedBy;
    if (assiste || estDeDemonstration(session.user.email)) return new NextResponse(null, { status: 204 });

    const reponse = await fetch(`${url}/api/send`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        // Umami fait la session de l'empreinte adresse + navigateur, et
        // écarte une requête sans navigateur.
        'user-agent': request.headers.get('user-agent') ?? '',
        'x-audimat-ip': getClientIP(request),
      },
      body: JSON.stringify(envoiAUmami(visite, site, hoteDe(request), session.user.id)),
      signal: AbortSignal.timeout(3000),
    });
    if (!reponse.ok) logger.warn('Audimat : visite refusée', { status: reponse.status });
  } catch (error) {
    logger.warn('Audimat : visite non transmise', { error: error instanceof Error ? error.message : 'inconnu' });
  }
  return new NextResponse(null, { status: 204 });
}
