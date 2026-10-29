/**
 * **Publier un événement d'agenda dans l'écran Devoirs — et l'en retirer.**
 *
 * Un devoir naît dans l'agenda et nulle part ailleurs (règle 6), mais **il se
 * publie par intention** : cette route est le bouton de la carte, et rien
 * d'autre n'y mène.
 *
 * **Pourquoi séparément de la programmation.** Un DS se pose des semaines à
 * l'avance, souvent avant qu'on sache qui le fera passer ni sur quoi. Publier
 * du même mouvement rendait l'agenda bloquant : on ne pouvait plus poser
 * l'événement sans lui trouver séance tenante une matière. Séparés, l'agenda
 * accepte ce qu'on lui donne, et **la publication refuse bruyamment** ce qui
 * ne tient pas. L'éditeur corrige, et republie.
 *
 * **Quatre conformités, et chacune se nomme** : la nature, la matière, au
 * moins une classe, et une date dans l'année scolaire. Aucune ne se devine et
 * aucune ne se tait.
 *
 * **Publier pose aussi les séances** (règle 32). L'agenda portait deux
 * boutons, et rien n'obligeait à presser les deux : 38 devoirs sur 40 se sont
 * retrouvés sans aucune séance. Or un devoir sans séance ne se surveille
 * pas — pas de séance, pas d'appel, pas d'absence, et l'élève qui ne compose
 * pas n'existe nulle part.
 */
import { republierApres } from '@/lib/sis/republier-apres';
import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { periodes, trimestres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { examinerLeChangement, trimestreDuJour } from '@/lib/sis/devoir';
import {
  classesDeLaPeriode,
  devoirDeLaPeriode,
  notesParClasse,
  publierLeDevoir,
  retirerLeDevoir
} from '@/lib/sis/devoir-en-base';
import { poserLesSeances, retirerLesSeances } from '@/lib/sis/seances-de-la-periode';
import { apercu, classesDeLaPeriode as classesDeLaPeriodeDuCalcul, recalculerLesClasses } from '@/lib/sis/temps-en-base';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

export async function PUT(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'agenda', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const publier = corps.publier !== false;

  try {
    const base = baseSis();

    const [periode] = await base.select().from(periodes).where(eq(periodes.id, id)).limit(1);
    // 404 et non 403 : le refus ne renseigne pas sur l'existence.
    if (!periode) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const devoir = await devoirDeLaPeriode(base, id);

    if (!publier) {
      /**
       * **Dépublier, c'est supprimer l'entrée** — donc la matrice tranche.
       * Un devoir noté ne se déprogramme plus : il n'aurait plus de date,
       * donc plus de trimestre, donc plus de bulletin où aller.
       */
      const jugement = examinerLeChangement(
        {
          natureAvant: 'devoir',
          natureApres: 'devoir',
          classesAvant: await classesDeLaPeriode(base, id),
          classesApres: [],
          jourAvant: periode.debutLe,
          jourApres: periode.debutLe,
          supprime: true
        },
        devoir ? await notesParClasse(base, devoir.id) : {}
      );

      if (!jugement.ok) {
        return NextResponse.json({ error: jugement.refus!.code, notes: jugement.refus!.notes }, { status: 409 });
      }

      const retire = await base.transaction((tx) => retirerLeDevoir(tx, id));

      if (retire) {
        await tracer({
          sujet: garde.adresse,
          role: garde.session.roles[0] ?? 'inconnu',
          genre: 'ecriture',
          objet: 'periode',
          objetId: id,
          detail: `« ${periode.libelle} » retirée de l’écran Devoirs`
        });
      }

      return NextResponse.json({ publie: false });
    }

    // **La nature d'abord.** Publier un atelier dans les devoirs n'a pas de
    // sens, et le laisser passer donnerait une entrée que rien ne rattache au
    // métier.
    if (periode.type !== 'devoir') {
      return NextResponse.json({ error: 'nature_non_devoir', nature: periode.type }, { status: 409 });
    }

    // **Sans classe, personne à noter.** Une entrée qui ne vise personne ne
    // deviendra jamais une note, et elle encombrerait l'écran sans jamais
    // s'expliquer.
    const cibles = await classesDeLaPeriode(base, id);
    if (cibles.length === 0) {
      return NextResponse.json({ error: 'sans_classe' }, { status: 409 });
    }

    /**
     * **Hors de l'année scolaire, pas de trimestre.** Les trimestres la
     * couvrent sans trou ; tomber dehors est une faute de saisie, et le
     * devoir n'aurait aucune colonne de bulletin où aller (règle 8).
     */
    const bornes = await base
      .select({ id: trimestres.id, rang: trimestres.rang, debut: trimestres.debut, fin: trimestres.fin })
      .from(trimestres)
      .where(eq(trimestres.annee, periode.annee))
      .orderBy(asc(trimestres.rang));

    const trimestre = trimestreDuJour(periode.debutLe, bornes);
    if (!trimestre) {
      return NextResponse.json({ error: 'hors_annee_scolaire', jour: periode.debutLe }, { status: 409 });
    }

    /**
     * **Sans matière, rien à publier.** Elle est connue dès la programmation
     * et vit sur l'événement ; publier sans elle donnerait un devoir qu'aucune
     * colonne de bulletin n'accueillerait.
     */
    if (!periode.matiereId) {
      return NextResponse.json({ error: 'matiere_manquante', champs: ['matiereId'] }, { status: 409 });
    }

    /**
     * **Un seul geste, une seule transaction.** Publier sans poser, ou poser
     * sans publier, laisserait un devoir à moitié né — et c'est exactement
     * l'état qu'on vient corriger.
     *
     * Les séances se reposent à chaque publication : une date déplacée dans
     * l'agenda doit déplacer les séances avec elle. Celles qui ont servi —
     * appel fait — survivent, détachées (`retirerLesSeances`).
     */
    let posees = 0;

    let etat: Awaited<ReturnType<typeof publierLeDevoir>> | null = null;
    const geste = async (tx: Parameters<Parameters<typeof base.transaction>[0]>[0]) => {
      etat = await publierLeDevoir(tx, { periodeId: id, parId: null });
      await retirerLesSeances(tx, id);
      posees = await poserLesSeances(tx, periode, periode.matiereId);
      // Ce que le devoir remplace part de l'emploi du temps de ses classes (0.03.2).
      return classesDeLaPeriodeDuCalcul(tx, id);
    };

    const portee = { du: periode.debutLe, au: periode.finLe };
    if (request.nextUrl.searchParams.get('apercu') === '1') return NextResponse.json({ apercu: await apercu(base, geste, portee) });

    const calcul = await base.transaction(async (tx) => recalculerLesClasses(tx, await geste(tx), portee));
    await republierApres(request, calcul);
    const sort = etat;

    if (sort === 'ne') {
      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'periode',
        objetId: id,
        detail: `« ${periode.libelle} » publiée dans Devoirs (${periode.matiereId}, T${trimestre.rang}), ${posees} séance(s) posée(s)`
      });
    }

    return NextResponse.json({
      publie: true,
      trimestre: trimestre.rang,
      matiereId: periode.matiereId,
      /** Ce que la publication a posé à l'emploi du temps — sans quoi pas d'appel. */
      seances: posees
    });
  } catch (error) {
    logger.error('SIS : le devoir n’a pas pu se publier', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
