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
import { republierApres } from '@/lib/sis/republier-apres';
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { bilanDeColle, collesDeLaClasse, colloscopesDeLAnnee, elevesEtGroupes, integrerLeColloscope, IntegrationImpossible, porteeDuGeste } from '@/lib/sis/colloscope-en-base';
import { lundiDe } from '@/lib/sis/colles-dates';
import { jourDecale } from '@/lib/sis/recurrence';
import { logger } from '@/lib/logger';
import { natureDeColloscope } from '@/lib/sis/natures';

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

/**
 * **Les colles datées de la classe** (lot 4) : la semaine `?du=<jour>` (sans,
 * celle du jour du centre), et celles de l'année à rattraper. `?eleves=1` :
 * les élèves de la classe et leur groupe, pour la vue *Par élève* (0.03.5).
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
    const lundi = lundiDe(JOUR.test(demande) ? demande : aujourdhui);
    // Ceux de chaque trimestre : la semaine se lit dans le sien, les colles à rattraper dans tous (0.22.23, lot 3).
    const siens = (await colloscopesDeLAnnee(base, annee, natureDeColloscope(request.nextUrl.searchParams.get('nature')), { tous: true })).filter((c) => c.classeId === classeId);
    if (!siens.length) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    const semaine = { debut: lundi, fin: jourDecale(lundi, 6) };
    const [lues, eleves] = await Promise.all([
      Promise.all(siens.map((k) => collesDeLaClasse(base, k, annee, semaine))),
      request.nextUrl.searchParams.get('eleves') === '1' ? elevesEtGroupes(base, classeId, annee) : undefined
    ]);
    const colles = {
      sansPeriode: lues.every((l) => l.sansPeriode),
      semaine: lues.flatMap((l) => l.semaine).sort((x, y) => x.debut.localeCompare(y.debut)),
      aRattraper: lues.flatMap((l) => l.aRattraper).sort((x, y) => x.debut.localeCompare(y.debut))
    };
    return NextResponse.json({ lundi, aujourdhui, ...colles, ...(eleves && { eleves }) });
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
  const corps = (await request.json().catch(() => ({}))) as { integrer?: unknown; semaine?: unknown };
  const integrer = corps.integrer !== false;
  const semaine = typeof corps.semaine === 'string' && JOUR.test(corps.semaine) ? lundiDe(corps.semaine) : undefined;
  const enApercu = request.nextUrl.searchParams.get('apercu') === '1';

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const maintenant = new Date();
    const annee = anneeScolaire(jourDuCentre(maintenant, fuseau));
    // Une semaine s'intègre dans le colloscope de son trimestre ; l'année, dans le dernier.
    const colloscope = (await colloscopesDeLAnnee(base, annee, natureDeColloscope(request.nextUrl.searchParams.get('nature')), { au: semaine })).find(
      (c) => c.classeId === classeId
    );
    if (!colloscope) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    // Le passé ne bouge pas : la portée part de l'heure du geste (0.03.3, lot C1).
    const portee = porteeDuGeste(heureMuraleDuCentre(maintenant, fuseau).replace('T', ' '), semaine);
    if (enApercu) {
      const essai = await integrerLeColloscope(base, colloscope, annee, integrer, { portee, apercu: true });
      return NextResponse.json({ apercu: bilanDeColle(colloscope.classe, essai, portee) });
    }
    const r = await integrerLeColloscope(base, colloscope, annee, integrer, { portee });
    await republierApres(request, [classeId]);

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'colloscope',
      objetId: classeId,
      detail: `${colloscope.classe} ${integrer ? 'intégré' : 'retiré des emplois du temps'}${semaine ? ` (semaine du ${semaine})` : ` (à partir du ${portee.depuis.slice(0, 10)})`} : ${r.poser.length} posée(s), ${r.corriger.length} corrigée(s), ${r.retirer.length} retirée(s), ${r.detacher.length} conservée(s)`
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
