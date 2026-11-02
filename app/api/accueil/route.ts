/**
 * GET /api/accueil — **l'accueil** (chantier 0.08) : la personne du bandeau.
 * À tout compte connecté : l'accueil n'est d'aucun module.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { compteDeLaSession } from '@/lib/notifications/compte';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { personneDeLAccueil } from '@/lib/accueil-personne';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const qui = await compteDeLaSession(request);
  if ('reponse' in qui) return qui.reponse;
  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));
    const personne = await personneDeLAccueil(base, qui.adresse.trim().toLowerCase(), annee);
    return NextResponse.json({ personne }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    logger.error('Accueil : la personne ne s’est pas lue', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
