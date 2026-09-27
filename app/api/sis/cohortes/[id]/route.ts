/**
 * **Une cohorte officielle** (chantier 0.14, lot 1) — sa correction (clore,
 * c'est poser sa fin) et son retrait.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { bornesDeLAnnee } from '@/lib/sis/calendrier';
import { lireLaCohorte } from '@/lib/sis/cohorte';
import { connusDe, contexteDesCohortes, ecrireLaCohorte, estUnDoublon, retirerLaCohorte } from '@/lib/sis/cohortes-en-base';
import { logger } from '@/lib/logger';

export async function PUT(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'cohortes', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));
    const lu = lireLaCohorte(corps, connusDe(await contexteDesCohortes(base, annee), bornesDeLAnnee(annee)));
    if (!lu.ok) return NextResponse.json({ error: lu.error, champs: lu.champs }, { status: 400 });

    const r = await ecrireLaCohorte(base, id, lu.cohorte, annee, garde.adresse);
    if (!r.ok) return NextResponse.json(r, { status: r.error === 'introuvable' ? 404 : 409 });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'cohorte',
      objetId: id,
      detail: `cohorte « ${lu.cohorte.nom} » corrigée · ${lu.cohorte.debutLe} → ${lu.cohorte.finLe} · ${lu.cohorte.membres.length} élève(s)`
    });
    return NextResponse.json({ id });
  } catch (error) {
    if (estUnDoublon(error)) return NextResponse.json({ error: 'deja_dans_la_serie', noms: [] }, { status: 409 });
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : la cohorte ne s’est pas corrigée', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'cohortes', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const { id } = await contexte.params;

  try {
    if (!(await retirerLaCohorte(baseSis(), id))) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    await tracer({ sujet: garde.adresse, role: garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'cohorte', objetId: id, detail: 'cohorte retirée' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    // Une cohorte désignée ailleurs (colloscope, séance : lots suivants) ne se retire pas.
    if ((error as { code?: string })?.code === '23503') return NextResponse.json({ error: 'cohorte_employee' }, { status: 409 });
    logger.error('SIS : la cohorte ne s’est pas retirée', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
