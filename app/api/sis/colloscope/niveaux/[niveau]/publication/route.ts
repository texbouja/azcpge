/**
 * **Publier les périodes de colle d'un niveau dans l'Agenda** (chantier
 * 0.22, lot 3.1) — calculées de ses bornes, vacances et concentrations
 * retirées. Aucun courrier : ce sont des dates, l'avis part avec le
 * colloscope d'une classe.
 *
 * Les périodes en place **font foi** : si le calcul ne les redonne pas —
 * retouchées dans l'Agenda, ou bornes changées —, le remplacement attend
 * `{ confirmer: true }`.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { publierLesPeriodes } from '@/lib/sis/colloscope-niveaux';
import { logger } from '@/lib/logger';

export async function POST(request: NextRequest, contexte: { params: Promise<{ niveau: string }> }) {
  const verdict = await exigerEcran(request, 'colloscope', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const niveau = decodeURIComponent((await contexte.params).niveau);
  const corps = (await request.json().catch(() => ({}))) as { confirmer?: unknown };

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));

    const r = await publierLesPeriodes(base, annee, niveau, corps.confirmer === true);
    if (!r.ok) {
      const statut = r.error === 'niveau_inconnu' ? 404 : 409;
      return NextResponse.json(r.error === 'periodes_retouchees' ? { error: r.error, enPlace: r.enPlace } : { error: r.error }, { status: statut });
    }

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'colloscope',
      objetId: niveau,
      detail: `périodes de colle ${niveau} publiées dans l’Agenda : ${r.periodes}`
    });

    return NextResponse.json({ periodes: r.periodes });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : les périodes de colle ne se sont pas publiées', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
