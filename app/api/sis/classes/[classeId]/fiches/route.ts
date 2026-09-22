/**
 * **Les fiches d'une classe** (chantier 0.11) — l'écran *Classes*.
 *
 * Même action RBAC que *Inscriptions* (`inscriptions consulter`) : ce qui
 * distingue ce qu'un professeur voit de ce que voit la scolarité n'est pas
 * un droit à part, c'est sa portée (`chargerLesFichesDeClasse`).
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { chargerLesFichesDeClasse } from '@/lib/sis/classe-fiches';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete } from '@/lib/sis/configuration';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest, contexte: { params: Promise<{ classeId: string }> }) {
  const verdict = await exigerEcran(request, 'inscriptions', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { classeId } = await contexte.params;

  try {
    const base = baseSis();
    const chargement = await chargerLesFichesDeClasse(base, { classeId, garde });

    // 404 et non 403 : le refus ne renseigne pas sur l'existence.
    if (!chargement.ok) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    return NextResponse.json(chargement);
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : les fiches de la classe ne se sont pas lues', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
