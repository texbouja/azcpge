import { NextRequest, NextResponse } from 'next/server';
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, cohortes, cohortesSeries, lmsCategories, lmsDroits, lmsPublications, lmsPublicationsClasses, lmsVisites, matieres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { cohortesDeLActeur } from '@/lib/lms/acces';
import { colleEtEleve } from '@/lib/lms/colles';
import { acteurDe } from '@/lib/lms/acces';
import { aDesQuizDAvant, migrerLesQuizDeLAuteur } from '@/lib/lms/quiz-anciens';
import type { Garde } from '@/lib/sis/garde';
import {
  type Cours,
  coursEnseignes,
  coursEtudies,
  espacesDuProfesseur,
  lireLesCategories,
  rangerLesCours,
  tousLesCours
} from '@/lib/lms/cours';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { dossierRacine } from '@/lib/lms/publications';
import { origineDe } from '@/lib/lms/origine';
import { rabattreLesArchives } from '@/lib/lms/archives';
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
  if (!verdict.ok) return murSeul(request, verdict.reponse);

  const { garde } = verdict;

  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const anneeCourante = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));

    const tout = !!garde.session.ecrans.lms?.consulter_tout;
    const publier = garde.peut('lms', 'publier');
    // **Ses quiz d'avant rejoignent leur fil** (0.68.4, lot 5) : dans sa session, la réponse sans les attendre.
    if (publier) void reprendreLesQuizDAvant(request, garde, base);

    let cours: Cours[] = [];
    let enseignes: Cours[] = [];
    const personneId = tout ? null : await personneParAdresse(base, garde.adresse);

    if (tout) {
      cours = await tousLesCours(base);
    } else {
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

    // **Ses cohortes** (0.20.1) : celles dont il est membre, pour la vie, et
    // celles qu'il a formées ou encadre — chacune a son fil.
    // La direction les voit toutes : leurs fils s'ouvrent depuis Courantes et
    // Archives, sans entrée chacun dans la barre.
    const siennes = tout ? null : await cohortesDeLActeur(base, garde.adresse, personneId);
    const idsCohortes = siennes ? [...new Set([...siennes.membre, ...siennes.animees.keys()])] : [];
    const lesCohortes =
      tout || idsCohortes.length
        ? await base
            // Sa nature, et la catégorie de sa nature (0.20.3) : la barre les range par nature.
            // Sa période et ses objectifs (0.20.6) : la carte de l'élève les montre.
            .select({
              id: cohortes.id,
              nom: cohortes.nom,
              annee: cohortes.annee,
              debutLe: cohortes.debutLe,
              finLe: cohortes.finLe,
              objectifs: cohortes.objectifs,
              nature: cohortesSeries.nature,
              categorieId: lmsCategories.id
            })
            .from(cohortes)
            .innerJoin(cohortesSeries, eq(cohortesSeries.id, cohortes.serieId))
            .leftJoin(lmsCategories, eq(lmsCategories.nature, cohortesSeries.nature))
            .where(and(tout ? undefined : inArray(cohortes.id, idsCohortes), eq(cohortes.origine, 'professeur')))
            .orderBy(desc(cohortes.annee), asc(cohortes.nom))
        : [];

    // **Au prochain geste de l'auteur** (lot 5) : ses publications devenues
    // archives passent en lecture dans Stalwart. En fond : l'ouverture du LMS
    // n'attend pas.
    if (publier && !tout) {
      const aujourdhui = jourDuCentre(new Date(), configuration.fuseau);
      const [creds, lmsId] = await Promise.all([getStalwartCredentials(request), dossierRacine(base, 'compte')]);
      if (creds && lmsId) {
        const ctx = { base, creds, lmsId, domaine: garde.adresse.split('@')[1] ?? '', origine: origineDe(request) };
        void rabattreLesArchives(ctx, garde.adresse, aujourdhui).catch((error) =>
          logger.warn('LMS : les archives n’ont pas été rabattues', { error: error instanceof Error ? error.message : 'inconnu' })
        );
      }
    }

    const [partage] = await base
      .select({ id: lmsDroits.publicationId })
      .from(lmsDroits)
      .where(eq(lmsDroits.adresse, garde.adresse))
      .limit(1);

    return NextResponse.json({
      anneeCourante,
      aujourdhui: jourDuCentre(new Date(), configuration.fuseau),
      annees,
      cours,
      espaces,
      classesDuNiveau,
      categories: await lireLesCategories(base),
      // Toutes les matières : une publication d'activité choisit la sienne (0.20.10).
      matieres: await base.select({ id: matieres.id, nom: matieres.nom }).from(matieres).orderBy(asc(matieres.nom)),
      fuseau: configuration.fuseau,
      nouveaux,
      partages: !!partage,
      cohortes: lesCohortes.map((k) => ({ ...k, publier: siennes?.animees.get(k.id) === 'editer' })),
      // La section « Colles » (0.22, lot 6) : dès qu'on en a une, même sans cours.
      colles: personneId ? await colleEtEleve(base, personneId, anneeCourante) : { colleur: false, eleve: false, programme: false, simulations: false },
      tout,
      publier,
      // Les éditeurs (0.32, 0.32.9) : à qui crée du contenu — professeurs, direction, colleurs, élèves.
      editeurs: tout || publier || garde.session.roles.includes('eleve') || (personneId ? (await colleEtEleve(base, personneId, anneeCourante)).colleur : false),
      administrer: garde.peut('lms', 'administrer'),
      // *Nouvelle annonce* (0.34) : professeurs, staff, superStaff.
      annoncer: garde.peut('lms', 'annoncer')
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

/**
 * **Le staff n'a que le mur** (0.34, plan § 6) : `annoncer` sans `consulter`.
 * Sa barre ne monte que la section *Annonces* ; aucun cours, aucune portée.
 * Sans `annoncer` non plus, le refus de `consulter` tient.
 */
async function murSeul(request: NextRequest, refus: NextResponse): Promise<NextResponse> {
  const verdict = await exigerEcran(request, 'lms', 'annoncer');
  if (!verdict.ok) return refus;
  try {
    const configuration = await lireLaConfiguration(baseSis());
    const anneeCourante = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));
    return NextResponse.json({
      anneeCourante,
      aujourdhui: jourDuCentre(new Date(), configuration.fuseau),
      annees: [anneeCourante],
      cours: [],
      espaces: [],
      classesDuNiveau: {},
      categories: [],
      fuseau: configuration.fuseau,
      nouveaux: {},
      partages: false,
      cohortes: [],
      tout: false,
      publier: false,
      editeurs: false,
      administrer: false,
      annoncer: true
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

async function reprendreLesQuizDAvant(request: NextRequest, garde: Garde, base: ReturnType<typeof baseSis>): Promise<void> {
  try {
    if (!(await aDesQuizDAvant(base, garde.adresse))) return;
    const acteur = await acteurDe(request, garde);
    if (acteur) await migrerLesQuizDeLAuteur(acteur);
  } catch (error) {
    logger.error('LMS : la reprise des quiz d’avant a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
  }
}
