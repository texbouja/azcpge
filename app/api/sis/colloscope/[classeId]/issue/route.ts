/**
 * **L'issue d'une colle à rattraper** (0.22.24) — l'onglet *Semaine* du
 * colloscope. `{ creneauId, semaine, issue }` : `rattrapee`, `abandonnee`,
 * ou `null` pour la rendre à rattraper.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { colloscopesDeLAnnee, mentionnerLIssue } from '@/lib/sis/colloscope-en-base';
import { natureDeColloscope } from '@/lib/sis/natures';
import { logger } from '@/lib/logger';

const JOUR = /^\d{4}-\d{2}-\d{2}$/;
const ISSUES = ['rattrapee', 'abandonnee'] as const;

export async function PUT(request: NextRequest, contexte: { params: Promise<{ classeId: string }> }) {
  const verdict = await exigerEcran(request, 'colloscope', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const { classeId } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const creneauId = typeof corps.creneauId === 'string' ? corps.creneauId : '';
  const semaine = typeof corps.semaine === 'string' && JOUR.test(corps.semaine) ? corps.semaine : '';
  const issue = (ISSUES as readonly unknown[]).includes(corps.issue) ? (corps.issue as (typeof ISSUES)[number]) : null;
  if (!creneauId || !semaine || (corps.issue !== null && !issue)) return NextResponse.json({ error: 'champs_manquants' }, { status: 400 });

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));
    const colloscope = (await colloscopesDeLAnnee(base, annee, natureDeColloscope(request.nextUrl.searchParams.get('nature')), { au: semaine })).find((c) => c.classeId === classeId);
    if (!colloscope) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    if (!(await mentionnerLIssue(base, colloscope, annee, { creneauId, semaine, issue, par: garde.adresse }))) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }
    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'colle_a_rattraper',
      objetId: `${creneauId}|${semaine}`,
      detail: `${colloscope.classe} : ${issue ?? 'à rattraper'}`
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    logger.error('SIS : l’issue de la colle ne s’est pas écrite', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
