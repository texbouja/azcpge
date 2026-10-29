import { NextRequest, NextResponse } from 'next/server';
import { notifier } from '@/lib/notifications/envoi';
import { logger } from '@/lib/logger';
import { compteDeLaSession } from '@/lib/notifications/compte';

/**
 * **Une notification d'essai** (chantier 0.04.7, lot 2) — envoyée par le
 * socle à tous les appareils du compte, par le chemin de toutes les autres.
 * `{ envoyes }` dit combien d'appareils le service de push a acceptés.
 */
export async function POST(request: NextRequest) {
  try {
    const qui = await compteDeLaSession(request);
    if ('reponse' in qui) return qui.reponse;
    const bilan = await notifier([qui.adresse], { titre: 'Notification d’essai', texte: 'Les notifications arrivent sur cet appareil.', lien: '/' }, 'essai');
    return NextResponse.json(bilan);
  } catch (error) {
    logger.error('Notifications : essai', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
