/**
 * **Reprogrammer une colle pour une semaine** (chantier 0.03.3, lot C3) —
 * l'onglet *Semaine* du colloscope. Jour, heure, salle, colleur de cette
 * semaine-là, ou *Pas de colle cette semaine* ; `DELETE` la rétablit.
 *
 * Le colloscope reste ce qu'il est : *Table* programme l'année. Le geste
 * intègre la semaine seule, garde à la colle son créneau et sa semaine —
 * ses évaluations la suivent —, et prévient son colleur (l'ancien et le
 * nouveau) et son groupe, eux seuls, si le colloscope est publié.
 *
 * Une colle passée, ou qui a servi, ne se reprogramme pas. `?apercu=1` dit
 * ce que le geste changerait, sans rien écrire.
 */
import { republierApres } from '@/lib/sis/republier-apres';
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { colloscopesDeLAnnee, IntegrationImpossible } from '@/lib/sis/colloscope-en-base';
import { prevenirDeLaPeriode, reprogrammerSurLaPeriode } from '@/lib/sis/colle-reprogrammee';
import { jourDeLaColle, lundiDe } from '@/lib/sis/colles-dates';
import type { Rapprochement, Reprogrammation } from '@/lib/sis/colles-seances';
import { natureDeColloscope } from '@/lib/sis/natures';
import { logger } from '@/lib/logger';

const JOUR = /^\d{4}-\d{2}-\d{2}$/;
const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;

type Lue = { ok: true; creneauId: string; semaine: string; cible: Omit<Reprogrammation, 'creneauId' | 'semaine'> | null } | { ok: false; error: string };

function lire(corps: Record<string, unknown>, retablir: boolean): Lue {
  const creneauId = typeof corps.creneauId === 'string' ? corps.creneauId : '';
  const semaine = typeof corps.semaine === 'string' && JOUR.test(corps.semaine) ? lundiDe(corps.semaine) : '';
  if (!creneauId || !semaine) return { ok: false, error: 'champs_manquants' };
  if (retablir) return { ok: true, creneauId, semaine, cible: null };
  if (corps.annulee === true) return { ok: true, creneauId, semaine, cible: { annulee: true, jour: null, debut: null, salle: null, colleurId: null } };
  const jour = Number(corps.jour);
  const debut = typeof corps.debut === 'string' ? corps.debut : '';
  if (!Number.isInteger(jour) || jour < 1 || jour > 7 || !HEURE.test(debut)) return { ok: false, error: 'champs_manquants' };
  const salle = typeof corps.salle === 'string' ? corps.salle.trim().slice(0, 60) || null : null;
  const colleurId = typeof corps.colleurId === 'string' && corps.colleurId ? corps.colleurId : null;
  return { ok: true, creneauId, semaine, cible: { annulee: false, jour, debut, salle, colleurId } };
}

async function reprogrammer(request: NextRequest, contexte: { params: Promise<{ classeId: string }> }, retablir: boolean) {
  const verdict = await exigerEcran(request, 'colloscope', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { classeId } = await contexte.params;
  const corps = retablir
    ? Object.fromEntries(request.nextUrl.searchParams.entries())
    : ((await request.json().catch(() => ({}))) as Record<string, unknown>);
  const lu = lire(corps, retablir);
  if (!lu.ok) return NextResponse.json({ error: lu.error }, { status: 400 });
  const { creneauId, semaine, cible } = lu;

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const instant = new Date();
    const maintenant = heureMuraleDuCentre(instant, fuseau).replace('T', ' ');
    const annee = anneeScolaire(jourDuCentre(instant, fuseau));
    const colloscope = (await colloscopesDeLAnnee(base, annee, natureDeColloscope(request.nextUrl.searchParams.get('nature')), { au: semaine })).find((c) => c.classeId === classeId);
    if (!colloscope || !colloscope.lignes.some((l) => l.creneaux.some((c) => c.id === creneauId))) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }

    if (cible?.colleurId) {
      const [connu] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.id, cible.colleurId)).limit(1);
      if (!connu) return NextResponse.json({ error: 'champs_manquants' }, { status: 400 });
    }
    // Une semaine, la période la plus courte (0.03.9) : le passé ne bouge pas, ni ce qui a servi.
    const apercu = request.nextUrl.searchParams.get('apercu') === '1';
    const r = await reprogrammerSurLaPeriode(base, { colloscope, annee, creneauId, du: semaine, au: semaine, cible, par: garde.adresse, maintenant, apercu });
    const [s0] = r.semaines;
    if (!s0 || s0.issue === 'pas_de_colle') return NextResponse.json({ error: 'pas_de_colle' }, { status: 409 });
    if (s0.issue === 'passee') return NextResponse.json({ error: 'colle_passee' }, { status: 409 });
    if (s0.issue === 'servie') return NextResponse.json({ error: 'colle_servie' }, { status: 409 });
    if (apercu) return NextResponse.json({ apercu: r.bilan });
    const bilan = r.bilan as Rapprochement;
    await republierApres(request, [classeId]);
    const prevenus = colloscope.publieLe ? await prevenirDeLaPeriode(base, await getStalwartCredentials(request), { classeId, annee, colloscope: colloscope.classe, semaines: r.semaines, par: garde.adresse }) : 0;
    const nouveauDebut = cible && !cible.annulee ? `${jourDeLaColle(semaine, cible.jour as number)} ${cible.debut}` : null;

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'colloscope',
      objetId: classeId,
      detail: `${colloscope.classe} · ${s0.avant?.matiere} ${s0.avant?.groupeColle}, semaine du ${semaine} : ${
        !cible ? 'rétablie' : cible.annulee ? 'pas de colle' : `reprogrammée ${nouveauDebut}`
      } · ${prevenus === null ? 'avis non parti' : `${prevenus} prévenu(s)`}`
    });

    return NextResponse.json({ posees: bilan.poser.length, corrigees: bilan.corriger.length, retirees: bilan.retirer.length, prevenus, avisNonParti: prevenus === null });
  } catch (error) {
    if (error instanceof IntegrationImpossible) return NextResponse.json({ error: error.code }, { status: 409 });
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : la colle ne s’est pas reprogrammée', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export const PUT = (request: NextRequest, contexte: { params: Promise<{ classeId: string }> }) => reprogrammer(request, contexte, false);
export const DELETE = (request: NextRequest, contexte: { params: Promise<{ classeId: string }> }) => reprogrammer(request, contexte, true);
