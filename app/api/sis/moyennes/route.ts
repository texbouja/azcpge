/**
 * **Les moyennes — la grille qu'on regarde, et les chiffres qu'on arrête.**
 *
 * `GET` rend les **notes harmonisées** de chaque DS et les **coefficients**
 * que le centre leur a donnés. Il ne rend **aucune moyenne** : celle-ci se
 * calcule dans la page, après qu'on a posé ou changé les coefficients
 * (règle 28). La renvoyer d'ici la figerait au moment de la requête, et le
 * bouton *Appliquer* n'aurait plus rien à appliquer.
 *
 * `POST` la **gèle**. C'est l'acte du conseil — le même geste que la
 * production du bulletin (règle 20), et il se date comme elle. Il écrase ce
 * qui s'y trouvait : une moyenne gelée deux fois ne coexiste pas avec
 * elle-même.
 *
 * **Le gel ne croit pas le nombre qu'on lui envoie.** La page poste la portée
 * — un trimestre, des grilles —, jamais des valeurs : le calcul se refait
 * ici, sur les mêmes coefficients et par le même code que l'affichage. Sans
 * quoi n'importe quel appelant écrirait au bulletin ce qu'il voudrait.
 *
 * **Une grille par (classe, matière).** C'est ainsi qu'on suit une classe dans
 * la durée : toutes les notes d'une matière côte à côte, un DS par colonne.
 *
 * **Le professeur y voit ses classes et sa matière, et la barre de filtre lui
 * est masquée.** Ce n'est pas un droit de moins — c'est la page qui ne lui
 * propose que ce qui le regarde.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { moyennesGelees, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { grillesDesMoyennes, sesAffectations } from '@/lib/sis/moyennes-en-base';
import { moyennesDeLaGrille } from '@/lib/sis/moyennes';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { tracer } from '@/lib/sis/trace';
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
    const siennes = await sesAffectations(base, portee, annee);

    const grilles = await grillesDesMoyennes(base, { annee, portee, tableau, siennes });

    /**
     * **Ce qui est déjà gelé se montre.** Sans cela, on ne saurait pas si la
     * colonne qu'on regarde est celle que le conseil a arrêtée ou une autre
     * qu'on vient de recalculer — et l'on gèlerait deux fois sans le savoir.
     */
    const gelees = grilles.length
      ? await base
          .select({
            trimestre: moyennesGelees.trimestre,
            classeId: moyennesGelees.classeId,
            matiereId: moyennesGelees.matiereId,
            personneId: moyennesGelees.personneId,
            valeur: moyennesGelees.valeur,
            geleeLe: moyennesGelees.geleeLe
          })
          .from(moyennesGelees)
          .where(
            and(
              eq(moyennesGelees.annee, annee),
              inArray(
                moyennesGelees.classeId,
                grilles.map((g) => g.classeId)
              )
            )
          )
      : [];

    /**
     * **Et seulement pour les grilles qu'on rend.** Filtrer sur la classe ne
     * suffit pas : le professeur de maths verrait les moyennes de physique de
     * sa classe, que sa page ne lui montre justement pas.
     */
    const rendues = new Set(grilles.map((g) => `${g.classeId}\u0000${g.matiereId}`));

    return NextResponse.json({
      annee,
      grilles,
      gelees: gelees
        .filter((g) => rendues.has(`${g.classeId}\u0000${g.matiereId}`))
        .map((g) => ({
          trimestre: g.trimestre,
          classeId: g.classeId,
          matiereId: g.matiereId,
          personneId: g.personneId,
          valeur: Number(g.valeur),
          geleeLe: g.geleeLe.toISOString()
        })),
      /** Seule la scolarité règle les coefficients ; le professeur lit. */
      regleLesCoefficients: garde.peut('notes', 'saisir'),
      /** Geler n'est pas saisir : arrêter les chiffres d'un conseil est un autre acte. */
      peutGeler: garde.peut('notes', 'geler'),
      /** Masquée pour le professeur : sa page ne lui propose que ce qui le regarde. */
      filtreOuvert: !siennes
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

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'notes', 'geler', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  /**
   * **Un trimestre, obligatoirement.** Une moyenne gelée sans période ne se
   * rattache à aucun conseil et aucun bulletin ne saurait où la lire. Geler
   * « toute l'année » donnerait un nombre qui n'est celui d'aucun conseil.
   */
  const trimestre = typeof corps.trimestre === 'number' ? corps.trimestre : NaN;

  if (!Number.isInteger(trimestre) || trimestre < 1 || trimestre > 3) {
    return NextResponse.json(
      { error: 'trimestre_non_choisi', champs: ['trimestre'] },
      { status: 400 }
    );
  }

  const demandees = Array.isArray(corps.grilles) ? corps.grilles : [];

  const portees = demandees
    .filter((g): g is { classeId: string; matiereId: string } =>
      !!g &&
      typeof g === 'object' &&
      typeof (g as Record<string, unknown>).classeId === 'string' &&
      typeof (g as Record<string, unknown>).matiereId === 'string'
    )
    .map((g) => ({ classeId: g.classeId, matiereId: g.matiereId }));

  if (portees.length === 0) {
    return NextResponse.json({ error: 'rien_a_geler', champs: ['grilles'] }, { status: 400 });
  }

  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));

    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));
    const tableau = await liensDeLEcran(base, 'notes');
    const siennes = await sesAffectations(base, portee, annee);

    /**
     * **On ne gèle que ce qu'on regarde.** Les grilles se relisent par la
     * portée de l'appelant ; une paire (classe, matière) qu'elle ne rend pas
     * est simplement absente du résultat — la même réponse que pour une paire
     * inventée, et elle ne dit rien de ce qui existe.
     */
    const toutes = await grillesDesMoyennes(base, { annee, portee, tableau, siennes });
    const retenues = toutes.filter((g) =>
      portees.some((p) => p.classeId === g.classeId && p.matiereId === g.matiereId)
    );

    if (retenues.length === 0) {
      return NextResponse.json({ error: 'rien_a_geler', champs: ['grilles'] }, { status: 400 });
    }

    /** Qui gèle, **quand il a une fiche** — la trace porte l'adresse. */
    const [signataire] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(eq(personnes.email, garde.adresse))
      .limit(1);

    let posees = 0;
    let retirees = 0;

    for (const grille of retenues) {
      const calculees = moyennesDeLaGrille(grille, (d) => Number(d.coefficient), trimestre);

      const lignes = [...calculees]
        .filter(
          (paire): paire is [string, { valeur: number; devoirs: number }] => paire[1] !== null
        )
        .map(([personneId, m]) => ({
          id: crypto.randomUUID(),
          annee,
          trimestre,
          classeId: grille.classeId,
          matiereId: grille.matiereId,
          personneId,
          valeur: m.valeur.toFixed(2),
          devoirs: m.devoirs,
          geleePar: signataire?.id ?? null
        }));

      /**
       * **Le gel écrase, et il écrase entièrement.** On retire d'abord la
       * portée : une moyenne gelée dont la note a depuis disparu doit
       * disparaître avec elle, sans quoi le bulletin porterait un chiffre que
       * plus rien ne soutient.
       */
      const retrait = await base
        .delete(moyennesGelees)
        .where(
          and(
            eq(moyennesGelees.annee, annee),
            eq(moyennesGelees.trimestre, trimestre),
            eq(moyennesGelees.classeId, grille.classeId),
            eq(moyennesGelees.matiereId, grille.matiereId)
          )
        )
        .returning({ id: moyennesGelees.id });

      retirees += retrait.length;

      if (lignes.length) {
        await base.insert(moyennesGelees).values(lignes);
        posees += lignes.length;
      }
    }

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'moyenne_gelee',
      objetId: `${annee}-T${trimestre}`,
      detail: `${retenues.length} grille(s) — ${posees} posée(s), ${retirees} retirée(s)`
    });

    return NextResponse.json({ trimestre, grilles: retenues.length, posees, retirees });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : les moyennes ne se sont pas gelées', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
