/**
 * **Les bornes des colles d'un niveau** (chantier 0.22, lot 3.1) : le
 * premier jour de la première semaine, le dernier jour de la dernière.
 * Elles font foi (0.03.3) : les corriger recalcule les colles intégrées de
 * ses classes, à partir de maintenant. `?apercu=1` dit ce qui bougerait.
 */
import { republierApres } from '@/lib/sis/republier-apres';
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { classesDeNiveau, garderLesBornes, niveauxDuColloscope } from '@/lib/sis/colloscope-niveaux';
import { recalculerLesColles } from '@/lib/sis/colloscope-en-base';
import { logger } from '@/lib/logger';

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

/** L'aperçu défait la transaction en la quittant par là. */
class AuRevoir extends Error {}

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

    const instant = new Date();
    const depuis = heureMuraleDuCentre(instant, fuseau).replace('T', ' ');
    let duNiveau: string[] = [];
    const geste = async (tx: Parameters<Parameters<typeof base.transaction>[0]>[0]) => {
      await garderLesBornes(tx, annee, niveau, { debut, fin }, garde.adresse);
      duNiveau = await classesDeNiveau(tx, annee, niveau);
      return recalculerLesColles(tx, duNiveau, annee, depuis);
    };
    const bilan = (l: Awaited<ReturnType<typeof geste>>) => ({
      classes: l.map(({ classe, r }) => ({ classe, posees: r.poser.length, retirees: r.retirer.length, corrigees: r.corriger.length, preservees: r.detacher.length })),
      chevauchements: [],
      portee: { du: depuis.slice(0, 10), au: null },
      confirmer: l.some(({ r }) => r.poser.length + r.retirer.length + r.corriger.length + r.detacher.length > 0)
    });

    if (request.nextUrl.searchParams.get('apercu') === '1') {
      let lu: Awaited<ReturnType<typeof geste>> = [];
      await base
        .transaction(async (tx) => {
          lu = await geste(tx);
          throw new AuRevoir();
        })
        .catch((e) => {
          if (!(e instanceof AuRevoir)) throw e;
        });
      return NextResponse.json({ apercu: bilan(lu) });
    }

    const fait = await base.transaction(geste);
    await republierApres(request, duNiveau);
    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'colloscope',
      objetId: niveau,
      detail: `bornes des colles ${niveau} : ${debut} → ${fin} · ${fait.map(({ classe, r }) => `${classe} +${r.poser.length} −${r.retirer.length} ~${r.corriger.length}`).join(', ')}`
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
