/**
 * **Les bornes des colles d'un niveau** (chantier 0.22, lot 3.1) : le
 * premier jour de la première semaine, le dernier jour de la dernière.
 * Gardées sans rien écrire dans l'Agenda : c'est *Publier* qui le fait.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { garderLesBornes, niveauxDuColloscope } from '@/lib/sis/colloscope-niveaux';
import { logger } from '@/lib/logger';

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

export async function PUT(request: NextRequest, contexte: { params: Promise<{ niveau: string }> }) {
  const verdict = await exigerEcran(request, 'colloscope', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const niveau = decodeURIComponent((await contexte.params).niveau);
  const corps = (await request.json().catch(() => ({}))) as { debutLe?: unknown; finLe?: unknown };
  const debut = typeof corps.debutLe === 'string' ? corps.debutLe : '';
  const fin = typeof corps.finLe === 'string' ? corps.finLe : '';

  if (!JOUR.test(debut)) return NextResponse.json({ error: 'date_invalide', champs: ['debutLe'] }, { status: 400 });
  if (!JOUR.test(fin)) return NextResponse.json({ error: 'date_invalide', champs: ['finLe'] }, { status: 400 });
  if (fin < debut) return NextResponse.json({ error: 'dates_inversees', champs: ['finLe'] }, { status: 400 });

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));
    if (!(await niveauxDuColloscope(base, annee)).some((n) => n.niveau === niveau)) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }

    await garderLesBornes(base, annee, niveau, { debut, fin }, garde.adresse);
    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'colloscope',
      objetId: niveau,
      detail: `bornes des colles ${niveau} : ${debut} → ${fin}`
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : les bornes des colles ne se sont pas gardées', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
