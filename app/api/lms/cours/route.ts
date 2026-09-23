import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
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

    return NextResponse.json({
      anneeCourante,
      annees,
      cours,
      espaces: publier ? espacesDuProfesseur(enseignes.filter((c) => c.annee === anneeCourante)) : [],
      categories: await lireLesCategories(base),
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
