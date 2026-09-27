/**
 * **Les cohortes officielles** (chantier 0.14, lot 1) — colle, simulation de
 * l'oral, TP : formées par la direction, dans *Scolarité*. `GET` les rend
 * avec ce que la modale propose ; `POST` en pose une.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { bornesDeLAnnee } from '@/lib/sis/calendrier';
import { lireLaCohorte } from '@/lib/sis/cohorte';
import { cohortesDeLAnnee, connusDe, contexteDesCohortes, ecrireLaCohorte, estUnDoublon } from '@/lib/sis/cohortes-en-base';
import { logger } from '@/lib/logger';

async function annee() {
  const { fuseau } = await lireLaConfiguration(baseSis());
  const aujourdhui = jourDuCentre(new Date(), fuseau);
  return { aujourdhui, annee: anneeScolaire(aujourdhui) };
}

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'cohortes', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const base = baseSis();
    const a = await annee();
    const [lesCohortes, contexte] = await Promise.all([cohortesDeLAnnee(base, a.annee), contexteDesCohortes(base, a.annee)]);
    return NextResponse.json({ ...a, cohortes: lesCohortes, ...contexte, peutEcrire: verdict.garde.ecrit('cohortes') });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : les cohortes ne se sont pas lues', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'cohortes', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  try {
    const base = baseSis();
    const a = await annee();
    const lu = lireLaCohorte(corps, connusDe(await contexteDesCohortes(base, a.annee), bornesDeLAnnee(a.annee)));
    if (!lu.ok) return NextResponse.json({ error: lu.error, champs: lu.champs }, { status: 400 });

    const r = await ecrireLaCohorte(base, null, lu.cohorte, a.annee, garde.adresse);
    if (!r.ok) return NextResponse.json(r, { status: 409 });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'cohorte',
      objetId: r.id,
      detail: `cohorte ${lu.cohorte.nature} « ${lu.cohorte.nom} » posée · ${lu.cohorte.membres.length} élève(s)`
    });
    return NextResponse.json({ id: r.id });
  } catch (error) {
    if (estUnDoublon(error)) return NextResponse.json({ error: 'deja_dans_la_serie', noms: [] }, { status: 409 });
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : la cohorte ne s’est pas posée', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
