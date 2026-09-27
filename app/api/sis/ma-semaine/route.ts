/**
 * GET /api/sis/ma-semaine — **ce que le professeur assure**, une semaine
 * (chantier 0.22, lot 3.1).
 *
 * Les séances qu'il tient (son affectation, hors colle), qu'il remplace, ou
 * qu'il colle ; puis, dans l'Agenda, ce qui n'est pas descendu en séances et
 * le concerne directement : un DS de sa matière dans l'une de ses classes,
 * le conseil de l'une de ses classes, un rattrapage publié dont il est le
 * colleur. Toujours **la personne qui demande** : aucun identifiant ne se lit
 * dans la requête.
 *
 * `?du=<lundi>` ; sans, la semaine du jour du centre.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { jourDuCentre } from '@/lib/sis/horloge';
import { lundiDe } from '@/lib/sis/colles-dates';
import { composerLaSemaine } from '@/lib/sis/ma-semaine';
import { semaineDe } from '@/lib/sis/ma-semaine-en-base';
import { logger } from '@/lib/logger';

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'ma_semaine', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const demande = request.nextUrl.searchParams.get('du')?.trim() ?? '';

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const aujourdhui = jourDuCentre(new Date(), fuseau);
    const lundi = lundiDe(JOUR.test(demande) ? demande : aujourdhui);

    const jours = await semaineDe(base, verdict.garde.adresse, lundi);
    // Sans fiche, rien n'est assuré : une semaine vide, dite comme telle.
    return NextResponse.json({
      lundi,
      aujourdhui,
      aUneFiche: !!jours,
      jours: jours ?? composerLaSemaine(lundi, [], [])
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : la semaine du professeur ne s’est pas lue', {
      error: error instanceof Error ? error.message : 'inconnu'
    });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
