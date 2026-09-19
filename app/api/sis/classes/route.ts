import { NextRequest, NextResponse } from 'next/server';
import { and, count, desc, eq, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, inscriptions, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { logger } from '@/lib/logger';

/**
 * GET /api/sis/classes — de quoi remplir un choix de classe, **et** de quoi
 * bâtir la navigation de l'annuaire.
 *
 * Même garde que la liste des personnes : une classe dit quels niveaux le
 * centre ouvre cette année, ce qui n'a pas à se lire de l'extérieur.
 *
 * **Les entrées de la barre latérale sont des données.** Une classe ouverte au
 * centre y apparaît sans qu'on redéploie. Mais **une classe n'est pas un
 * écran** : les droits se donnent par écran, et une ligne de droits par classe
 * serait à refaire à chaque rentrée. La classe est une *portée* — l'écran
 * reste `inscriptions`, elle dit seulement ce qu'on y regarde.
 *
 * L'effectif accompagne chaque entrée parce qu'il se lit d'un coup d'œil et
 * qu'il coûte un `GROUP BY` : le demander plus tard, une classe à la fois,
 * coûterait neuf requêtes pour la même page.
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'inscriptions', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const base = baseSis();

    // L'année la plus récente fait foi : une personne réinscrite l'an suivant
    // ne doit pas compter deux fois dans la classe qu'elle a quittée.
    const derniere = base.$with('derniere').as(
      base
        .select({
          personneId: inscriptions.personneId,
          classeId: inscriptions.classeId,
          rang: sql<number>`row_number() over (partition by ${inscriptions.personneId} order by ${inscriptions.annee} desc)`.as('rang')
        })
        .from(inscriptions)
    );

    const lignes = await base
      .with(derniere)
      .select({
        id: classes.id,
        nom: classes.nom,
        niveau: classes.niveau,
        anneeDeCycle: classes.anneeDeCycle,
        annee: classes.annee,
        effectif: count(derniere.personneId)
      })
      .from(classes)
      .leftJoin(derniere, and(eq(derniere.classeId, classes.id), eq(derniere.rang, 1)))
      .groupBy(classes.id, classes.nom, classes.niveau, classes.anneeDeCycle, classes.annee)
      .orderBy(desc(classes.annee), classes.nom);

    // Les deux groupes qui ne sont pas des classes : ceux qui attendent une
    // affectation, et ceux qui enseignent.
    const parStatut = await base
      .select({ statut: personnes.statut, effectif: count() })
      .from(personnes)
      .groupBy(personnes.statut);

    const compte = (statut: string) => parStatut.find((l) => l.statut === statut)?.effectif ?? 0;

    return NextResponse.json({
      classes: lignes,
      groupes: { candidats: compte('candidat'), enseignants: compte('enseignant'), anciens: compte('ancien') }
    });
  } catch (error) {
    logger.error('SIS : la liste des classes a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
