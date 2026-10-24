import { NextRequest, NextResponse } from 'next/server';
import { and, count, desc, eq, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, inscriptions, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { dansLaPortee, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { logger } from '@/lib/logger';
import { cohortesDuCompte, elevesParCohorte, lireLeTableauDesCohortes } from '@/lib/sis/cohortes-portee';
import { elevesEncadresPar } from '@/lib/sis/tipe-en-base';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';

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
  const verdict = await exigerEcran(request, 'classes', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const base = baseSis();
    const portee = await porteeDeLaPersonne(base, verdict.garde.adresse, tientLeTemps(verdict.garde));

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

    /**
     * **La classe est une portée, et cette route l'impose enfin.**
     *
     * Elle rendait toutes les classes du centre, ce qui ne se voyait pas tant
     * que seuls des rôles à portée entière l'atteignaient. Le professeur
     * arrivé le 23 sept. y lisait les neuf classes, dont les huit qu'il
     * n'enseigne pas. Le commentaire en tête de ce fichier le disait depuis
     * toujours — « la classe est une *portée* » — sans que rien ne l'applique.
     */
    const siennes = portee.toutes
      ? lignes
      : lignes.filter((l) => dansLaPortee(portee, l.id));

    /**
     * **Les classes qu'une cohorte ouvre** (0.14, lot 3) : un colleur voit la
     * classe de ses groupes, réduite à leurs élèves — l'effectif le dit.
     * *Mes classes* ne les demande pas (`?enseignees=1`, 0.04.5 lot 4) : le
     * professeur n'y lit que les classes qu'il enseigne.
     */
    const enseigneesSeules = request.nextUrl.searchParams.get('enseignees') === '1';
    if (!portee.toutes && !enseigneesSeules) {
      const { fuseau } = await lireLaConfiguration(base);
      const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));
      const [tenues, tableau] = await Promise.all([
        cohortesDuCompte(base, verdict.garde.adresse, annee),
        lireLeTableauDesCohortes(base, 'classes')
      ]);
      // Et ce que l'encadrement TIPE ouvre (0.90) : les élèves qu'on encadre.
      const encadres = await elevesEncadresPar(base, verdict.garde.adresse, annee);
      for (const l of lignes) {
        if (siennes.includes(l)) continue;
        const ouverts = new Set([...(elevesParCohorte(tableau, tenues, l.id, 'classes', 'consulter') ?? []), ...(encadres.get(l.id) ?? [])]);
        if (ouverts.size) siennes.push({ ...l, effectif: ouverts.size });
      }
    }

    // Les deux groupes qui ne sont pas des classes : ceux qui attendent une
    // affectation, et ceux qui enseignent. **Ils n'appartiennent qu'à
    // l'annuaire** : qui ne tient pas le temps n'a rien à y compter.
    const parStatut = portee.toutes
      ? await base.select({ statut: personnes.statut, effectif: count() }).from(personnes).groupBy(personnes.statut)
      : [];

    const compte = (statut: string) => parStatut.find((l) => l.statut === statut)?.effectif ?? 0;

    return NextResponse.json({
      classes: siennes,
      groupes: { candidats: compte('candidat'), enseignants: compte('enseignant'), anciens: compte('ancien') }
    });
  } catch (error) {
    logger.error('SIS : la liste des classes a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
