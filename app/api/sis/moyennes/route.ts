/**
 * **Les moyennes — la grille qu'on regarde, un aperçu vivant.**
 *
 * `GET` rend les **notes harmonisées** de chaque DS et les **coefficients**
 * que le centre leur a donnés. Il ne rend **aucune moyenne** : celle-ci se
 * calcule dans la page, après qu'on a posé ou changé les coefficients
 * (règle 28). La renvoyer d'ici la figerait au moment de la requête, et le
 * bouton *Appliquer* n'aurait plus rien à appliquer.
 *
 * **Rien ne se gèle ici.** Une moyenne n'existe pas comme valeur en base : ce
 * qui se gèle, c'est le tuple note-harmonisée-et-coefficient d'un devoir, et
 * cela se passe à la clôture d'un conseil (`/api/sis/conseils/[id]/cloture`),
 * pas sur cet écran de préparation.
 *
 * **Une grille par (classe, matière).** C'est ainsi qu'on suit une classe dans
 * la durée : toutes les notes d'une matière côte à côte, un DS par colonne.
 *
 * **Le professeur y voit ses classes, toutes matières** (règle 29). Les
 * professeurs d'une classe forment une équipe : ils préparent les mêmes élèves
 * au même concours, et ce que la classe fait en physique regarde celui qui l'a
 * en maths. Sa barre de filtre reste donc ouverte, pour qu'il puisse se
 * ramener à la sienne. **La classe, elle, demeure la limite.**
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { and, eq } from 'drizzle-orm';
import { inscriptions } from '@/db/schema';
import { grillesDesMoyennes } from '@/lib/sis/moyennes-en-base';
import { lesRendus } from '@/lib/sis/suivi';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'notes', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;

  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));

    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));
    const tableau = await liensDeLEcran(base, 'notes');
    const grilles = garde.session.roles.includes('eleve') && !garde.peut('notes', 'saisir')
      ? await lesSiennes(base, annee, portee, tableau)
      : await grillesDesMoyennes(base, { annee, portee, tableau });

    return NextResponse.json({
      annee,
      grilles,
      /** Seule la scolarité règle les coefficients ; le professeur lit. */
      regleLesCoefficients: garde.peut('notes', 'saisir'),
      /**
       * **Ouverte pour tout le monde** (règle 29). Elle l'était pour la
       * scolarité seule, et le professeur se retrouvait épinglé sur sa
       * matière : c'était le traiter en intrus chez ses propres élèves.
       */
      filtreOuvert: true
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : les moyennes ne se sont pas lues', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

/**
 * **L'élève lit ses moyennes** (16 nov. 2026) — comme sur sa fiche : les
 * grilles de sa classe, lues à la portée de la classe (à la sienne, `soi`,
 * aucun devoir n'est retenu et l'écran restait vide), réduites aux épreuves
 * rendues et à sa seule ligne. Rien de ses camarades ne quitte le serveur.
 */
async function lesSiennes(
  base: ReturnType<typeof baseSis>,
  annee: string,
  portee: Awaited<ReturnType<typeof porteeDeLaPersonne>>,
  tableau: Awaited<ReturnType<typeof liensDeLEcran>>
) {
  const moi = portee.personneId;
  if (!moi) return [];
  const [inscription] = await base
    .select({ classeId: inscriptions.classeId })
    .from(inscriptions)
    .where(and(eq(inscriptions.personneId, moi), eq(inscriptions.annee, annee)))
    .limit(1);
  if (!inscription) return [];
  return (await grillesDesMoyennes(base, { annee, portee: { ...portee, toutes: true }, tableau }))
    .filter((g) => g.classeId === inscription.classeId)
    .map(lesRendus)
    .map((g) => ({ ...g, eleves: g.eleves.filter((e) => e.personneId === moi) }))
    .filter((g) => g.devoirs.length > 0);
}
