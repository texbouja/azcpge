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
import { and, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { collesReprogrammations, groupesDeColle, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { expedierCourrier } from '@/lib/sis/courrier';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import {
  bilanDeColle,
  colleAServi,
  collesDeLaClasse,
  colloscopesDeLAnnee,
  integrerLeColloscope,
  IntegrationImpossible,
  porteeDuGeste,
  reprogrammationsDe,
  type ColleNommee
} from '@/lib/sis/colloscope-en-base';
import { avisDeReprogrammation } from '@/lib/sis/colloscope-avis';
import { jourDeLaColle, lundiDe } from '@/lib/sis/colles-dates';
import type { Reprogrammation } from '@/lib/sis/colles-seances';
import { jourDecale } from '@/lib/sis/recurrence';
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
    const colloscope = (await colloscopesDeLAnnee(base, annee, natureDeColloscope(request.nextUrl.searchParams.get('nature')))).find((c) => c.classeId === classeId);
    if (!colloscope || !colloscope.lignes.some((l) => l.creneaux.some((c) => c.id === creneauId))) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }

    const laSemaine = { debut: semaine, fin: jourDecale(semaine, 6) };
    const avant = (await collesDeLaClasse(base, colloscope, annee, laSemaine)).semaine.find((c) => c.creneauId === creneauId);
    if (!avant) return NextResponse.json({ error: 'pas_de_colle' }, { status: 409 });
    // Le passé ne bouge pas, ni ce qui a servi.
    const nouveauDebut = cible && !cible.annulee ? `${jourDeLaColle(semaine, cible.jour as number)} ${cible.debut}:00` : null;
    if (avant.debut < maintenant || (nouveauDebut && nouveauDebut < maintenant)) return NextResponse.json({ error: 'colle_passee' }, { status: 409 });
    if (await colleAServi(base, creneauId, semaine)) return NextResponse.json({ error: 'colle_servie' }, { status: 409 });
    if (cible?.colleurId) {
      const [connu] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.id, cible.colleurId)).limit(1);
      if (!connu) return NextResponse.json({ error: 'champs_manquants' }, { status: 400 });
    }

    const portee = porteeDuGeste(maintenant, semaine);
    const autres = (await reprogrammationsDe(base, [creneauId])).filter((r) => r.semaine !== semaine);
    const reprogrammations = cible ? [...autres, { creneauId, semaine, ...cible }] : autres;

    if (request.nextUrl.searchParams.get('apercu') === '1') {
      const essai = await integrerLeColloscope(base, colloscope, annee, true, { portee, apercu: true, reprogrammations });
      return NextResponse.json({ apercu: bilanDeColle(colloscope.classe, essai, portee) });
    }

    const cle = and(eq(collesReprogrammations.creneauId, creneauId), eq(collesReprogrammations.semaine, semaine));
    if (cible) {
      const ligne = { ...cible, modifieLe: instant, modifiePar: garde.adresse };
      await base
        .insert(collesReprogrammations)
        .values({ creneauId, semaine, ...ligne })
        .onConflictDoUpdate({ target: [collesReprogrammations.creneauId, collesReprogrammations.semaine], set: ligne });
    } else {
      await base.delete(collesReprogrammations).where(cle);
    }
    const r = await integrerLeColloscope(base, colloscope, annee, true, { portee });
    await republierApres(request, [classeId]);

    const apres: ColleNommee | undefined = (await collesDeLaClasse(base, colloscope, annee, laSemaine)).semaine.find((c) => c.creneauId === creneauId);
    const prevenus = colloscope.publieLe ? await prevenir(request, base, { classeId, annee, colloscope: colloscope.classe, avant, apres, par: garde.adresse }) : 0;

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'colloscope',
      objetId: classeId,
      detail: `${colloscope.classe} · ${avant.matiere} ${avant.groupeColle}, semaine du ${semaine} : ${
        !cible ? 'rétablie' : cible.annulee ? 'pas de colle' : `reprogrammée ${nouveauDebut?.slice(0, 16)}`
      } · ${prevenus === null ? 'avis non parti' : `${prevenus} prévenu(s)`}`
    });

    return NextResponse.json({ posees: r.poser.length, corrigees: r.corriger.length, retirees: r.retirer.length, prevenus, avisNonParti: prevenus === null });
  } catch (error) {
    if (error instanceof IntegrationImpossible) return NextResponse.json({ error: error.code }, { status: 409 });
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : la colle ne s’est pas reprogrammée', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

/** Le colleur, l'ancien et le nouveau, et le groupe : eux seuls. Rend leur nombre, `null` si l'avis n'est pas parti. */
async function prevenir(
  request: NextRequest,
  base: ReturnType<typeof baseSis>,
  c: { classeId: string; annee: string; colloscope: string; avant: ColleNommee; apres: ColleNommee | undefined; par: string }
): Promise<number | null> {
  const creds = await getStalwartCredentials(request);
  if (!creds) return null;
  const colleurIds = [...new Set([c.avant.colleurId, c.apres?.colleurId].filter((id): id is string => !!id))];
  const [colleurs, eleves] = await Promise.all([
    colleurIds.length ? base.select({ email: personnes.email }).from(personnes).where(inArray(personnes.id, colleurIds)) : Promise.resolve([]),
    base
      .selectDistinct({ email: personnes.email })
      .from(groupesDeColle)
      .innerJoin(personnes, eq(personnes.id, groupesDeColle.personneId))
      .where(and(eq(groupesDeColle.classeId, c.classeId), eq(groupesDeColle.annee, c.annee), eq(groupesDeColle.groupe, c.avant.groupeColle)))
  ]);
  const prevenus = [...new Set([...colleurs, ...eleves].map((p) => p.email).filter(Boolean))];
  const colle = (x: ColleNommee) => ({ jour: x.jour, debut: x.debut.slice(11, 16), salle: x.salle, colleur: x.colleur });
  const avis = avisDeReprogrammation({
    classe: c.colloscope,
    matiere: c.avant.matiere,
    groupe: c.avant.groupeColle,
    avant: colle(c.avant),
    apres: c.apres && c.apres.etat !== 'annulee' ? colle(c.apres) : null
  });
  try {
    await expedierCourrier(creds, { destinataire: c.par, copiesCachees: prevenus, sujet: avis.sujet, corps: avis.corps, lien: '/sis/ma-semaine' });
    return prevenus.length;
  } catch (error) {
    logger.warn('SIS : l’avis de la colle reprogrammée n’est pas parti', { error: error instanceof Error ? error.message : 'inconnu' });
    return null;
  }
}

export const PUT = (request: NextRequest, contexte: { params: Promise<{ classeId: string }> }) => reprogrammer(request, contexte, false);
export const DELETE = (request: NextRequest, contexte: { params: Promise<{ classeId: string }> }) => reprogrammer(request, contexte, true);
