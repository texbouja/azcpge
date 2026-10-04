/**
 * **Intégrer le colloscope d'une classe** (chantier 0.22, lot 3.1) — ses
 * colles descendent dans l'emploi du temps, comme une période de l'Agenda.
 *
 * **Un acte, pas un effet de bord** : l'import et la correction n'écrivent
 * que le colloscope. *Intégrer* rapproche : ce qui n'a pas bougé reste, ce
 * qui a changé se corrige en place, ce que le colloscope ne demande plus
 * part. Le Calendrier suit au *Publier* de l'emploi du temps.
 *
 * `{ integrer: false }` retire les colles de l'emploi du temps. Ce qui a eu
 * lieu reste, dans les deux sens.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { collesDeLaClasse, colloscopesDeLAnnee, integrerLeColloscope, IntegrationImpossible } from '@/lib/sis/colloscope-en-base';
import { lundiDe } from '@/lib/sis/colles-dates';
import { jourDecale } from '@/lib/sis/recurrence';
import { estDeDemonstration } from '@/lib/identite/voir-comme';
import { logger } from '@/lib/logger';
import { natureDeColloscope } from '@/lib/sis/natures';

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

/**
 * **Les colles datées de la classe** (lot 4) : la semaine `?du=<jour>` (sans,
 * celle du jour du centre), et celles de l'année à rattraper.
 */
export async function GET(request: NextRequest, contexte: { params: Promise<{ classeId: string }> }) {
  const verdict = await exigerEcran(request, 'colloscope', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const { classeId } = await contexte.params;
  const demande = request.nextUrl.searchParams.get('du')?.trim() ?? '';

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const aujourdhui = jourDuCentre(new Date(), fuseau);
    const annee = anneeScolaire(aujourdhui);
    const colloscope = (await colloscopesDeLAnnee(base, annee, natureDeColloscope(request.nextUrl.searchParams.get('nature')), estDeDemonstration(verdict.garde.adresse))).find((c) => c.classeId === classeId);
    if (!colloscope) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const lundi = lundiDe(JOUR.test(demande) ? demande : aujourdhui);
    return NextResponse.json({ lundi, aujourdhui, ...(await collesDeLaClasse(base, colloscope, annee, { debut: lundi, fin: jourDecale(lundi, 6) })) });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : les colles datées ne se sont pas lues', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function PUT(request: NextRequest, contexte: { params: Promise<{ classeId: string }> }) {
  const verdict = await exigerEcran(request, 'colloscope', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { classeId } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as { integrer?: unknown };
  const integrer = corps.integrer !== false;

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));
    const colloscope = (await colloscopesDeLAnnee(base, annee, natureDeColloscope(request.nextUrl.searchParams.get('nature')), estDeDemonstration(verdict.garde.adresse))).find((c) => c.classeId === classeId);
    if (!colloscope) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const r = await integrerLeColloscope(base, colloscope, annee, integrer);

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'colloscope',
      objetId: classeId,
      detail: `${colloscope.classe} ${integrer ? 'intégré' : 'retiré des emplois du temps'} : ${r.poser.length} posée(s), ${r.corriger.length} corrigée(s), ${r.retirer.length} retirée(s), ${r.detacher.length} conservée(s)`
    });

    return NextResponse.json({
      integre: integrer,
      posees: r.poser.length,
      corrigees: r.corriger.length,
      retirees: r.retirer.length,
      conservees: r.detacher.length,
      inchangees: r.inchangees
    });
  } catch (error) {
    if (error instanceof IntegrationImpossible) return NextResponse.json({ error: error.code }, { status: 409 });
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : le colloscope ne s’est pas intégré', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
