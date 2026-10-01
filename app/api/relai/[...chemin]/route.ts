import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';

/**
 * **Notre relais de notifications, servi sous az.mpstar.ma** (chantier
 * 0.04.3, lot 2) — `/api/relai/api/push/…` passe au conteneur `relai-push`,
 * le relais Bulwark épinglé, sur le réseau du socle.
 *
 * Deux clients : **Stalwart**, qui y pousse ses vérifications et ses arrivées
 * (il exige `https`) ; **le navigateur**, qui s'y inscrit et y lit sa clé
 * VAPID, de la même origine que le socle. Le relais ne voit aucun contenu de
 * courrier : des jetons opaques, des identifiants de messages, des heures.
 *
 * Seules ses routes publiques passent : `api/push/*` et `api/health`. Les
 * métriques restent sur le réseau du socle.
 */
const RELAI = process.env.RELAI_PUSH_INTERNE ?? 'http://relai-push:3003';
const PERMIS = /^api\/(push\/[A-Za-z0-9/_\-.%]+|health)$/;

type Contexte = { params: Promise<{ chemin: string[] }> };

async function passer(request: NextRequest, contexte: Contexte): Promise<Response> {
  const chemin = (await contexte.params).chemin.join('/');
  if (!PERMIS.test(chemin)) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
  try {
    const corps = request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer();
    const reponse = await fetch(`${RELAI}/${chemin}`, {
      method: request.method,
      headers: { 'content-type': request.headers.get('content-type') ?? 'application/json' },
      body: corps,
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store'
    });
    return new Response(await reponse.arrayBuffer(), {
      status: reponse.status,
      headers: { 'content-type': reponse.headers.get('content-type') ?? 'application/json', 'cache-control': 'no-store' }
    });
  } catch (error) {
    logger.error('Relais : injoignable', { chemin: chemin.replace(/[^/]+$/, ':id'), error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'relais_injoignable' }, { status: 502 });
  }
}

export const GET = passer;
export const POST = passer;
export const DELETE = passer;
