import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { activitesDeLAgenda } from '@/lib/sis/activite-agenda';
import { logger } from '@/lib/logger';

/**
 * GET /api/sis/periodes/activites — **les activités que la fenêtre de
 * l'Agenda propose comme natures** (chantier 0.20.10) : celles de l'année
 * que leur terme n'a pas passées, avec leur période — un événement d'une
 * activité tombe dedans.
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'agenda', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const aujourdhui = jourDuCentre(new Date(), fuseau);
    return NextResponse.json({ activites: await activitesDeLAgenda(base, anneeScolaire(aujourdhui), aujourdhui) });
  } catch (error) {
    logger.error('SIS : les activités de l’Agenda ne se sont pas lues', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
