import { NextRequest, NextResponse } from 'next/server';
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { affectations, cahierEntrees, classes, cohortes, lmsDroits, lmsPublications, lmsPublicationsClasses, lmsVisites, personnes, seances } from '@/db/schema';
import { TYPES_DU_CAHIER } from '@/lib/lms/cahier-regles';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { cohortesDeLActeur } from '@/lib/lms/acces';
import { colleEtEleve } from '@/lib/lms/colles';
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

    // **Qui enseigne chaque cours**, pour les cartes de la direction (écran
    // d'une classe) : les affectations du SIS, par classe et matière.
    const enseignants: Record<string, string[]> = {};
    // **La dernière publication de chaque cours**, visible et non retirée : le
    // corps de sa carte (Sadik, 28 sept.).
    const dernieres: Record<string, { titre: string; publieeLe: Date; publieeLeMurale: string; categorieId: string }> = {};
    // **Le contrôle du cahier de textes** (0.25) : par cours de l'année, les
    // séances faites et celles qui n'ont pas d'entrée.
    const cahiers: Record<string, { passees: number; sansEntree: number }> = {};
    if (tout) {
      const maintenant = heureMuraleDuCentre(new Date(), configuration.fuseau).replace('T', ' ');
      const comptes = await base
        .select({
          classeId: seances.classeId,
          matiereId: seances.matiereId,
          passees: sql<number>`count(*)::int`,
          sansEntree: sql<number>`count(*) filter (where ${cahierEntrees.seanceId} is null)::int`
        })
        .from(seances)
        .leftJoin(cahierEntrees, eq(cahierEntrees.seanceId, seances.id))
        .where(and(eq(seances.annee, anneeCourante), inArray(seances.type, [...TYPES_DU_CAHIER]), sql`${seances.fin} <= ${maintenant}::timestamp`))
        .groupBy(seances.classeId, seances.matiereId);
      for (const c of comptes) cahiers[`${c.classeId}|${c.matiereId}`] = { passees: c.passees, sansEntree: c.sansEntree };

      const pubs = await base
        .selectDistinctOn([lmsPublicationsClasses.classeId, lmsPublications.matiereId], {
          classeId: lmsPublicationsClasses.classeId,
          matiereId: lmsPublications.matiereId,
          titre: lmsPublications.titre,
          publieeLe: lmsPublications.publieeLe,
          categorieId: lmsPublications.categorieId
        })
        .from(lmsPublications)
        .innerJoin(lmsPublicationsClasses, eq(lmsPublicationsClasses.publicationId, lmsPublications.id))
        .where(and(isNotNull(lmsPublications.publieeLe), isNull(lmsPublications.retireeLe)))
        .orderBy(lmsPublicationsClasses.classeId, lmsPublications.matiereId, desc(lmsPublications.publieeLe));
      for (const p of pubs) {
        dernieres[`${p.classeId}|${p.matiereId}`] = {
          titre: p.titre,
          publieeLe: p.publieeLe as Date,
          publieeLeMurale: heureMuraleDuCentre(p.publieeLe as Date, configuration.fuseau),
          categorieId: p.categorieId
        };
      }

      const lignes = await base
        .select({ classeId: affectations.classeId, matiereId: affectations.matiereId, nom: personnes.nom, prenom: personnes.prenom })
        .from(affectations)
        .innerJoin(personnes, eq(personnes.id, affectations.personneId))
        .orderBy(asc(personnes.nom));
      for (const l of lignes) {
        const cle = `${l.classeId}|${l.matiereId}`;
        const nom = `${l.prenom} ${l.nom}`;
        if (!(enseignants[cle] ?? []).includes(nom)) enseignants[cle] = [...(enseignants[cle] ?? []), nom];
      }
    }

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
    // La direction les voit toutes : leurs fils s'ouvrent depuis Actives et
    // Archives, sans entrée chacun dans la barre.
    const siennes = tout ? null : await cohortesDeLActeur(base, garde.adresse, personneId);
    const idsCohortes = siennes ? [...new Set([...siennes.membre, ...siennes.animees.keys()])] : [];
    const lesCohortes =
      tout || idsCohortes.length
        ? await base
            .select({ id: cohortes.id, nom: cohortes.nom, annee: cohortes.annee, finLe: cohortes.finLe })
            .from(cohortes)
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
      enseignants,
      dernieres,
      cahiers,
      espaces,
      classesDuNiveau,
      categories: await lireLesCategories(base),
      fuseau: configuration.fuseau,
      nouveaux,
      partages: !!partage,
      cohortes: lesCohortes.map((k) => ({ ...k, publier: siennes?.animees.get(k.id) === 'editer' })),
      // La section « Colles » (0.22, lot 6) : dès qu'on en a une, même sans cours.
      colles: personneId ? await colleEtEleve(base, personneId, anneeCourante) : { colleur: false, eleve: false },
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
