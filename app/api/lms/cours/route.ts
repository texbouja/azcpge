import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, gt, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, lmsDroits, lmsPublications, lmsPublicationsClasses, lmsVisites } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import {
  type Cours,
  coursEnseignes,
  coursEtudies,
  espacesDuProfesseur,
  lireLesCategories,
  rangerLesCours,
  tousLesCours
} from '@/lib/lms/cours';
import { logger } from '@/lib/logger';

/**
 * GET /api/lms/cours — ce que la barre latérale du LMS monte : les cours du
 * compte, ses espaces communs, les catégories, et ce qu'il peut y faire.
 *
 * La portée se calcule ici, jamais sur parole (plan 0.20, § 5) : l'action
 * `consulter_tout` du RBAC ouvre toutes les classes ; sinon la personne voit
 * ce qu'elle enseigne et ce qu'elle a étudié.
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;

  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const anneeCourante = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));

    const tout = !!garde.session.ecrans.lms?.consulter_tout;
    const publier = garde.peut('lms', 'publier');

    let cours: Cours[] = [];
    let enseignes: Cours[] = [];

    if (tout) {
      cours = await tousLesCours(base);
    } else {
      const personneId = await personneParAdresse(base, garde.adresse);
      if (personneId) {
        enseignes = publier ? await coursEnseignes(base, personneId) : [];
        cours = rangerLesCours([...enseignes, ...(await coursEtudies(base, personneId))]);
      }
    }

    const annees = [...new Set([anneeCourante, ...cours.map((c) => c.annee)])].sort().reverse();

    // **Le repère « nouveau »**, par cours, pour l'élève seul : ce qui est
    // devenu visible depuis sa dernière visite.
    const nouveaux: Record<string, number> = {};
    if (!tout && !publier && cours.length) {
      const lignes = await base
        .select({
          classeId: lmsPublicationsClasses.classeId,
          matiereId: lmsPublications.matiereId,
          n: sql<number>`count(*)::int`
        })
        .from(lmsPublications)
        .innerJoin(lmsPublicationsClasses, eq(lmsPublicationsClasses.publicationId, lmsPublications.id))
        .leftJoin(
          lmsVisites,
          and(
            eq(lmsVisites.adresse, garde.adresse),
            eq(lmsVisites.classeId, lmsPublicationsClasses.classeId),
            eq(lmsVisites.matiereId, lmsPublications.matiereId)
          )
        )
        .where(
          and(
            isNotNull(lmsPublications.publieeLe),
            isNull(lmsPublications.retireeLe),
            or(isNull(lmsVisites.vueLe), gt(lmsPublications.publieeLe, lmsVisites.vueLe))
          )
        )
        .groupBy(lmsPublicationsClasses.classeId, lmsPublications.matiereId);
      const siens = new Set(cours.map((c) => `${c.classeId}|${c.matiereId}`));
      for (const l of lignes) {
        const cle = `${l.classeId}|${l.matiereId}`;
        if (siens.has(cle)) nouveaux[cle] = l.n;
      }
    }

    // Un DS commun vise les classes d'un niveau : celles de l'année, par niveau.
    const espaces = publier ? espacesDuProfesseur(enseignes.filter((c) => c.annee === anneeCourante)) : [];
    const niveaux = [...new Set(espaces.map((e) => e.niveau).filter((n): n is string => !!n))];
    const classesDuNiveau: Record<string, Array<{ id: string; nom: string }>> = {};
    if (niveaux.length) {
      const lignes = await base
        .select({ id: classes.id, nom: classes.nom, niveau: classes.niveau })
        .from(classes)
        .where(and(eq(classes.annee, anneeCourante), inArray(classes.niveau, niveaux)))
        .orderBy(asc(classes.nom));
      for (const c of lignes) classesDuNiveau[c.niveau] = [...(classesDuNiveau[c.niveau] ?? []), { id: c.id, nom: c.nom }];
    }

    const [partage] = await base
      .select({ id: lmsDroits.publicationId })
      .from(lmsDroits)
      .where(eq(lmsDroits.adresse, garde.adresse))
      .limit(1);

    return NextResponse.json({
      anneeCourante,
      annees,
      cours,
      espaces,
      classesDuNiveau,
      categories: await lireLesCategories(base),
      fuseau: configuration.fuseau,
      nouveaux,
      partages: !!partage,
      tout,
      publier,
      administrer: garde.peut('lms', 'administrer')
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('LMS : les cours n’ont pas pu se lire', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
