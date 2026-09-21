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
 * **Le professeur y voit ses classes, toutes matières** (règle 29). Les
 * professeurs d'une classe forment une équipe : ils préparent les mêmes élèves
 * au même concours, et ce que la classe fait en physique regarde celui qui l'a
 * en maths. Sa barre de filtre reste donc ouverte, pour qu'il puisse se
 * ramener à la sienne. **La classe, elle, demeure la limite.**
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, matieres, moyennesGelees, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { grillesDesMoyennes } from '@/lib/sis/moyennes-en-base';
import { moyennesDeLaGrille, trousDeLaGrille, type Trou } from '@/lib/sis/moyennes';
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
    const grilles = await grillesDesMoyennes(base, { annee, portee, tableau });

    /**
     * **Ce qui est déjà gelé se montre** — et pour toutes les classes qu'on
     * regarde, **non pour les seules qui ont une grille**.
     *
     * La nuance porte le dégel (règle 31) : un gel dont toutes les notes ont
     * depuis été effacées n'a plus de grille à l'écran. Le borner aux grilles
     * rendues le rendrait invisible, donc indéfaisable, et son chiffre périmé
     * resterait au bulletin — exactement le blocage que le dégel existe pour
     * ouvrir.
     *
     * **La classe est la limite** (règle 29), ici comme partout sur cet écran.
     */
    const regardees = portee.toutes ? null : portee.classes.map((c) => c.id);

    const gelees =
      regardees && regardees.length === 0
        ? []
        : await base
            .select({
              trimestre: moyennesGelees.trimestre,
              classeId: moyennesGelees.classeId,
              classe: classes.nom,
              matiereId: moyennesGelees.matiereId,
              matiere: matieres.nom,
              personneId: moyennesGelees.personneId,
              valeur: moyennesGelees.valeur,
              geleeLe: moyennesGelees.geleeLe
            })
            .from(moyennesGelees)
            .innerJoin(classes, eq(classes.id, moyennesGelees.classeId))
            .innerJoin(matieres, eq(matieres.id, moyennesGelees.matiereId))
            .where(
              and(
                eq(moyennesGelees.annee, annee),
                regardees ? inArray(moyennesGelees.classeId, regardees) : undefined
              )
            );

    return NextResponse.json({
      annee,
      grilles,
      gelees: gelees.map((g) => ({
        trimestre: g.trimestre,
        classeId: g.classeId,
        classe: g.classe,
        matiereId: g.matiereId,
        matiere: g.matiere,
        personneId: g.personneId,
        valeur: Number(g.valeur),
        geleeLe: g.geleeLe.toISOString()
      })),
      /** Seule la scolarité règle les coefficients ; le professeur lit. */
      regleLesCoefficients: garde.peut('notes', 'saisir'),
      /** Geler n'est pas saisir : arrêter les chiffres d'un conseil est un autre acte. */
      peutGeler: garde.peut('notes', 'geler'),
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

    /**
     * **On ne gèle que ce qu'on regarde.** Les grilles se relisent par la
     * portée de l'appelant ; une paire (classe, matière) qu'elle ne rend pas
     * est simplement absente du résultat — la même réponse que pour une paire
     * inventée, et elle ne dit rien de ce qui existe.
     */
    const toutes = await grillesDesMoyennes(base, { annee, portee, tableau });
    const retenues = toutes.filter((g) =>
      portees.some((p) => p.classeId === g.classeId && p.matiereId === g.matiereId)
    );

    if (retenues.length === 0) {
      return NextResponse.json({ error: 'rien_a_geler', champs: ['grilles'] }, { status: 400 });
    }

    /**
     * **Une grille trouée ne se gèle pas** (règle 30), et le refus **nomme la
     * case**. Un « grille incomplète » sans plus obligerait à relire trente
     * lignes à l'œil — le refus désigne l'élève et le devoir.
     *
     * **Le contrôle porte sur toutes les grilles demandées avant d'en écrire
     * une seule** : geler la moitié d'une page laisserait un conseil devant
     * des chiffres arrêtés pour certaines matières et pas pour d'autres, sans
     * que rien ne dise lesquelles.
     */
    const trous: Array<Trou & { classeId: string; classe: string; matiereId: string; matiere: string }> = [];

    for (const grille of retenues) {
      for (const trou of trousDeLaGrille(grille, trimestre)) {
        trous.push({
          ...trou,
          classeId: grille.classeId,
          classe: grille.classe,
          matiereId: grille.matiereId,
          matiere: grille.matiere
        });
      }
    }

    if (trous.length > 0) {
      return NextResponse.json({ error: 'grille_trouee', trous }, { status: 409 });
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

/**
 * **DELETE — dégeler** (règle 31).
 *
 * Sans cela, **blocage garanti** : une grille gelée puis corrigée — une note
 * retirée le temps d'une vérification — devient trouée, le regel se refuse
 * (règle 30), et le chiffre périmé reste au bulletin sans que rien puisse
 * l'en retirer.
 *
 * Dégeler n'est pas corriger : c'est **rendre la grille à son état d'avant le
 * conseil**, celui où la moyenne se calcule et ne s'écrit nulle part.
 *
 * **Il ne passe pas par la grille**, mais par les lignes gelées elles-mêmes.
 * C'est ce qui permet de défaire un gel dont la grille a disparu — toutes ses
 * notes effacées, plus rien à l'écran —, cas où le regel répondrait
 * « rien à geler » et laisserait les lignes inatteignables.
 */
export async function DELETE(request: NextRequest) {
  const verdict = await exigerEcran(request, 'notes', 'geler', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const p = request.nextUrl.searchParams;
  const trimestre = Number(p.get('trimestre'));
  const classeId = (p.get('classeId') ?? '').trim();
  const matiereId = (p.get('matiereId') ?? '').trim();

  if (!Number.isInteger(trimestre) || trimestre < 1 || trimestre > 3) {
    return NextResponse.json({ error: 'trimestre_non_choisi', champs: ['trimestre'] }, { status: 400 });
  }

  if (!classeId || !matiereId) {
    return NextResponse.json({ error: 'rien_a_degeler', champs: ['classeId'] }, { status: 400 });
  }

  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));

    /**
     * **La classe reste la limite.** On ne dégèle pas une classe qu'on ne
     * regarde pas, et une classe hors portée répond comme une classe
     * inventée — elle ne dit rien de ce qui existe.
     */
    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));

    if (!portee.toutes && !portee.classes.some((c) => c.id === classeId)) {
      return NextResponse.json({ error: 'rien_a_degeler', champs: ['classeId'] }, { status: 400 });
    }

    const retirees = await base
      .delete(moyennesGelees)
      .where(
        and(
          eq(moyennesGelees.annee, annee),
          eq(moyennesGelees.trimestre, trimestre),
          eq(moyennesGelees.classeId, classeId),
          eq(moyennesGelees.matiereId, matiereId)
        )
      )
      .returning({ id: moyennesGelees.id });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'moyenne_gelee',
      objetId: `${annee}-T${trimestre}`,
      detail: `dégel — ${retirees.length} retirée(s)`
    });

    return NextResponse.json({ trimestre, retirees: retirees.length });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : les moyennes ne se sont pas dégelées', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
