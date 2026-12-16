/**
 * **Une colle, corrigée depuis l'emploi du temps** (chantier 0.03.9, lot 2).
 *
 * - GET `?seance=` : ce que la fenêtre montre — le jour, l'heure, la salle,
 *   le colleur de la séance, et les colleurs possibles de sa matière.
 * - PUT `{ seance, du, au, jour, debut, salle, colleurId }` ou
 *   `{ seance, du, au, annulee: true }` : la reprogrammation de chaque
 *   semaine de la période où le créneau a sa colle ; `?apercu=1` n'écrit rien.
 * - DELETE `?seance=&du=&au=` : la période revient au colloscope.
 *
 * La séance n'est pas la source : le colloscope l'est, et sa
 * reprogrammation — que *Colloscope*, *Mes colles*, les évaluations suivent.
 * Une semaine passée, ou dont la colle a servi, ne change pas : le bilan la
 * nomme.
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes, seances } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { republierApres } from '@/lib/sis/republier-apres';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { colleursDesMatieres, colloscopesDeLAnnee, IntegrationImpossible } from '@/lib/sis/colloscope-en-base';
import { prevenirDeLaPeriode, reprogrammerSurLaPeriode, type Cible } from '@/lib/sis/colle-reprogrammee';
import { NATURE_DE_LA_COLLE } from '@/lib/sis/natures';
import { rangDuJour } from '@/lib/sis/recurrence';
import { logger } from '@/lib/logger';

const JOUR = /^\d{4}-\d{2}-\d{2}$/;
const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** La séance de colle, son colloscope et son créneau ; nul si ce n'en est pas une. */
async function laColle(base: ReturnType<typeof baseSis>, seanceId: string) {
  const [s] = await base
    .select({ id: seances.id, type: seances.type, debut: seances.debut, salle: seances.salle, colleurId: seances.colleurId, matiereId: seances.matiereId, classeId: seances.classeId, annee: seances.annee, creneauId: seances.creneauColleId })
    .from(seances)
    .where(eq(seances.id, seanceId))
    .limit(1);
  if (!s || s.type !== NATURE_DE_LA_COLLE || !s.creneauId || !s.classeId) return null;
  const colloscope = (await colloscopesDeLAnnee(base, s.annee, undefined, { tous: true })).find((c) => c.classeId === s.classeId && c.lignes.some((l) => l.creneaux.some((x) => x.id === s.creneauId)));
  return colloscope ? { seance: s, colloscope, creneauId: s.creneauId } : null;
}

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'edt', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  try {
    const base = baseSis();
    const c = await laColle(base, request.nextUrl.searchParams.get('seance') ?? '');
    if (!c) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    const { seance: s } = c;
    const colleurs = s.matiereId ? (await colleursDesMatieres(base, new Set([s.matiereId]))).map((p) => ({ id: p.id, nom: p.nom })) : [];
    return NextResponse.json({
      jour: rangDuJour(s.debut.slice(0, 10)) + 1,
      debut: s.debut.slice(11, 16),
      salle: s.salle,
      colleurId: s.colleurId,
      colleurs
    });
  } catch (error) {
    logger.error('SIS : la colle de l’emploi du temps ne se lit pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

async function reprogrammer(request: NextRequest, retablir: boolean) {
  const verdict = await exigerEcran(request, 'edt', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const corps = retablir ? Object.fromEntries(request.nextUrl.searchParams.entries()) : ((await request.json().catch(() => ({}))) as Record<string, unknown>);
  const du = typeof corps.du === 'string' && JOUR.test(corps.du) ? corps.du : '';
  const au = typeof corps.au === 'string' && JOUR.test(corps.au) ? corps.au : '';
  if (!du || !au || au < du) return NextResponse.json({ error: 'champs_manquants', champs: ['periode'] }, { status: 400 });

  let cible: Cible | null = null;
  if (!retablir) {
    if (corps.annulee === true) cible = { annulee: true, jour: null, debut: null, salle: null, colleurId: null };
    else {
      const jour = Number(corps.jour);
      const debut = typeof corps.debut === 'string' ? corps.debut : '';
      if (!Number.isInteger(jour) || jour < 1 || jour > 7 || !HEURE.test(debut)) return NextResponse.json({ error: 'champs_manquants', champs: ['jour', 'debut'] }, { status: 400 });
      const salle = typeof corps.salle === 'string' ? corps.salle.trim().slice(0, 60) || null : null;
      const colleurId = typeof corps.colleurId === 'string' && corps.colleurId ? corps.colleurId : null;
      cible = { annulee: false, jour, debut, salle, colleurId };
    }
  }

  try {
    const base = baseSis();
    const c = await laColle(base, typeof corps.seance === 'string' ? corps.seance : '');
    if (!c) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    if (cible?.colleurId) {
      const [connu] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.id, cible.colleurId)).limit(1);
      if (!connu) return NextResponse.json({ error: 'champs_manquants', champs: ['colleurId'] }, { status: 400 });
    }
    const { fuseau } = await lireLaConfiguration(base);
    const instant = new Date();
    const maintenant = heureMuraleDuCentre(instant, fuseau).replace('T', ' ');
    const annee = anneeScolaire(jourDuCentre(instant, fuseau));
    const apercu = request.nextUrl.searchParams.get('apercu') === '1';
    const r = await reprogrammerSurLaPeriode(base, { colloscope: c.colloscope, annee, creneauId: c.creneauId, du, au, cible, par: garde.adresse, maintenant, apercu });
    const semaines = r.semaines.map((s) => ({ semaine: s.semaine, issue: s.issue }));
    if (apercu) return NextResponse.json({ semaines, apercu: r.bilan });

    const faites = semaines.filter((s) => s.issue === 'faite');
    if (!faites.length) return NextResponse.json({ semaines, prevenus: 0 });
    await republierApres(request, [c.colloscope.classeId]);
    const prevenus = c.colloscope.publieLe
      ? await prevenirDeLaPeriode(base, await getStalwartCredentials(request), { classeId: c.colloscope.classeId, annee, colloscope: c.colloscope.classe, semaines: r.semaines, par: garde.adresse })
      : 0;
    const avant = r.semaines.find((s) => s.avant)?.avant;
    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'colloscope',
      objetId: c.colloscope.classeId,
      detail: `${c.colloscope.classe} · ${avant?.matiere} ${avant?.groupeColle}, du ${du} au ${au} (emploi du temps), ${faites.length} semaine(s) : ${
        !cible ? 'rétablie' : cible.annulee ? 'pas de colle' : `reprogrammée j${cible.jour} ${cible.debut}`
      } · ${prevenus === null ? 'avis non parti' : `${prevenus} prévenu(s)`}`
    });
    return NextResponse.json({ semaines, prevenus, avisNonParti: prevenus === null });
  } catch (error) {
    if (error instanceof IntegrationImpossible) return NextResponse.json({ error: error.code }, { status: 409 });
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : la colle de l’emploi du temps ne s’est pas reprogrammée', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export const PUT = (request: NextRequest) => reprogrammer(request, false);
export const DELETE = (request: NextRequest) => reprogrammer(request, true);
