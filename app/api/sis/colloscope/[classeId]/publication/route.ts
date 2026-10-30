/**
 * **Publier le colloscope d'une classe** (chantier 0.22, lot 3.1), sur le
 * patron du rattrapage : publié, il entre dans le flux des colles, et
 * colleurs et élèves sont **prévenus**.
 *
 * **Publier intègre d'abord** (Sadik, 27 sept.) : l'avis doit dire ce que
 * l'emploi du temps porte, et il le porte après intégration. L'avis part ensuite, au nom du staff qui agit
 * (décision 8) ; la publication ne s'écrit qu'ensuite — un avis qui échoue
 * ne laisse rien de publié que personne n'aurait appris.
 *
 * **L'avis est un lien** (0.22.11, Sadik, 30 oct.) : chaque colleur reçoit
 * le sien, vers le colloscope de la classe filtré sur lui ; les élèves, un
 * seul en copie cachée, vers *Mes colles*. Le staff qui publie ne reçoit
 * rien — publier toutes les classes l'inondait d'avis qui ne le
 * concernaient pas. `{ publier: false }` dépublie, sans avis.
 */
import { republierApres } from '@/lib/sis/republier-apres';
import { NextRequest, NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { colloscopes, groupesDeColle, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { expedierCourrier } from '@/lib/sis/courrier';
import { origineDe } from '@/lib/lms/origine';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { bilanDeColle, colloscopesDeLAnnee, integrerLeColloscope, IntegrationImpossible, porteeDuGeste } from '@/lib/sis/colloscope-en-base';
import { avisDeColloscope } from '@/lib/sis/colloscope-avis';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';
import { natureDeColloscope } from '@/lib/sis/natures';

export async function PUT(request: NextRequest, contexte: { params: Promise<{ classeId: string }> }) {
  const verdict = await exigerEcran(request, 'colloscope', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { classeId } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as { publier?: unknown };
  const publier = corps.publier !== false;

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const maintenant = new Date();
    const annee = anneeScolaire(jourDuCentre(maintenant, fuseau));
    const colloscope = (await colloscopesDeLAnnee(base, annee, natureDeColloscope(request.nextUrl.searchParams.get('nature')))).find((c) => c.classeId === classeId);
    if (!colloscope) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const laClasse = and(eq(colloscopes.classeId, classeId), eq(colloscopes.annee, annee));
    const trace = (detail: string) =>
      tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'colloscope',
        objetId: classeId,
        detail
      });

    if (!publier) {
      await base.update(colloscopes).set({ publieLe: null, publiePar: null }).where(laClasse);
      await trace(`${colloscope.classe} dépublié`);
      return NextResponse.json({ publie: false });
    }

    // Publier intègre l'année à partir de maintenant : le passé ne bouge pas (0.03.3, lot C1).
    const portee = porteeDuGeste(heureMuraleDuCentre(maintenant, fuseau).replace('T', ' '));
    if (request.nextUrl.searchParams.get('apercu') === '1') {
      const essai = await integrerLeColloscope(base, colloscope, annee, true, { portee, apercu: true });
      return NextResponse.json({ apercu: bilanDeColle(colloscope.classe, essai, portee) });
    }

    const creds = await getStalwartCredentials(request);
    if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });

    const colleurIds = [...new Set(colloscope.lignes.flatMap((l) => l.creneaux.map((c) => c.colleurId)).filter((id): id is string => !!id))];
    const [colleurs, eleves] = await Promise.all([
      colleurIds.length
        ? base.select({ id: personnes.id, email: personnes.email }).from(personnes).where(inArray(personnes.id, colleurIds))
        : Promise.resolve([]),
      // Les élèves qui ont un groupe : cohortes ou inscription (0.14, lot 2).
      base
        .selectDistinct({ email: personnes.email })
        .from(groupesDeColle)
        .innerJoin(personnes, eq(personnes.id, groupesDeColle.personneId))
        .where(and(eq(groupesDeColle.classeId, classeId), eq(groupesDeColle.annee, annee)))
    ]);

    // L'emploi du temps d'abord : l'avis dit ce qu'il porte.
    const integration = await integrerLeColloscope(base, colloscope, annee, true, { portee });
    await republierApres(request, [classeId]);
    await trace(
      `${colloscope.classe} intégré avant publication : ${integration.poser.length} posée(s), ${integration.corriger.length} corrigée(s), ${integration.retirer.length} retirée(s)`
    );

    const origine = origineDe(request);
    const simulation = colloscope.nature === 'simulation' ? '&nature=simulation' : '';
    try {
      for (const c of colleurs) {
        if (!c.email) continue;
        const vue = `/sis/colloscope?classe=${encodeURIComponent(classeId)}&colleur=${encodeURIComponent(c.id)}${simulation}`;
        const avis = avisDeColloscope(colloscope, `${origine}${vue}`);
        await expedierCourrier(creds, { destinataire: c.email, sujet: avis.sujet, corps: avis.corps, lien: vue });
      }
      const adressesEleves = [...new Set(eleves.map((e) => e.email).filter((e): e is string => !!e))];
      if (adressesEleves.length) {
        const avis = avisDeColloscope(colloscope, `${origine}/sis/mes-colles`);
        await expedierCourrier(creds, { copiesCachees: adressesEleves, sujet: avis.sujet, corps: avis.corps, lien: '/sis/mes-colles' });
      }
    } catch (error) {
      logger.warn('SIS : l’avis du colloscope n’est pas parti', { error: error instanceof Error ? error.message : 'inconnu' });
      return NextResponse.json({ error: 'avis_non_parti' }, { status: 502 });
    }

    await base.update(colloscopes).set({ publieLe: new Date(), publiePar: garde.adresse }).where(laClasse);
    await trace(`${colloscope.classe} publié · ${colleurs.length} colleur(s), ${eleves.length} élève(s) prévenu(s)`);

    return NextResponse.json({ publie: true, colleurs: colleurs.length, eleves: eleves.length });
  } catch (error) {
    if (error instanceof IntegrationImpossible) return NextResponse.json({ error: error.code }, { status: 409 });
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : le colloscope n’a pas pu se publier', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
