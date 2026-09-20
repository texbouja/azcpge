/**
 * **La feuille d'un devoir — l'épreuve entière, et ce qu'on y saisit.**
 *
 * `GET` déroule la liste : **tous les élèves de toutes les classes visées**,
 * et non ceux de la classe qu'on regarde. L'harmonisation porte sur l'épreuve
 * entière (règle 4) ; dérouler classe par classe donnerait autant d'échelles
 * que de classes, sous lesquelles un rang ne veut plus rien dire.
 *
 * `PUT` pose une note, et **c'est elle qui fait naître la ligne** (règle 9).
 * Rien ne s'écrit avant : créer deux cents lignes vides à la programmation
 * remplirait la base d'entrées mortes, qu'une correction dans l'agenda
 * laisserait orphelines sans que personne les voie.
 *
 * **Trois états, et ils se distinguent** :
 *
 * | | en base | ce que cela dit |
 * | --- | --- | --- |
 * | pas encore corrigé | aucune ligne | la copie attend |
 * | copie non rendue | une ligne, `absent` | l'élève n'a pas composé |
 * | noté | une ligne, `valeur` | ce que le correcteur a écrit |
 *
 * Et **une absence n'est pas un zéro** (règle 5) : elle sort du numérateur et
 * du dénominateur, n'a pas de rang, et n'entre pas dans les extrêmes qui
 * fixent l'échelle.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import {
  classes,
  devoirs,
  inscriptions,
  matieres,
  notes,
  periodes,
  personnes,
  rectifications
} from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { etendueSurLesNotes, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { classesDeLaPeriode, correcteursPossibles } from '@/lib/sis/devoir-en-base';
import { etendue, harmoniser, pourAfficher, rangs, type Copie } from '@/lib/sis/calcul';
import { nomAffiche } from '@/lib/sis/noms';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

/** Le devoir, son événement, et les classes qu'il vise. */
async function lEpreuve(base: ReturnType<typeof baseSis>, id: string) {
  const [devoir] = await base
    .select({
      id: devoirs.id,
      periodeId: devoirs.periodeId,
      libelle: periodes.libelle,
      jour: periodes.debutLe,
      annee: periodes.annee,
      matiere: matieres.nom,
      matiereCourt: matieres.nomCourt,
      matiereId: periodes.matiereId,
      bareme: devoirs.bareme,
      coefficient: devoirs.coefficient,
      noteMin20: devoirs.noteMin20,
      noteMax20: devoirs.noteMax20
    })
    .from(devoirs)
    .innerJoin(periodes, eq(periodes.id, devoirs.periodeId))
    .leftJoin(matieres, eq(matieres.id, periodes.matiereId))
    .where(eq(devoirs.id, id))
    .limit(1);

  if (!devoir) return null;

  return { ...devoir, classeIds: await classesDeLaPeriode(base, devoir.periodeId) };
}

/**
 * **Hors portée, on répond comme si le devoir n'existait pas.**
 *
 * Un 403 confirmerait son existence à qui n'a pas à la connaître ; le 404 est
 * la même réponse que pour un identifiant inventé.
 */
async function laRegarde(
  base: ReturnType<typeof baseSis>,
  adresse: string,
  tient: boolean,
  epreuve: { classeIds: string[]; jour: string }
) {
  const portee = await porteeDeLaPersonne(base, adresse, tient);
  if (portee.toutes) return true;

  const tableau = await liensDeLEcran(base, 'notes');

  // La date compte : un professeur arrivé en janvier n'ouvre pas la feuille
  // d'un DS de septembre, sauf clause (règle 23).
  return epreuve.classeIds.some(
    (c) => etendueSurLesNotes(tableau, portee, c, epreuve.jour) === 'classe'
  );
}

export async function GET(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'notes', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;

  try {
    const base = baseSis();
    const epreuve = await lEpreuve(base, id);
    if (!epreuve) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    if (!(await laRegarde(base, garde.adresse, tientLeTemps(garde), epreuve))) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }

    const eleves = epreuve.classeIds.length
      ? await base
          .select({
            personneId: personnes.id,
            nom: personnes.nom,
            prenom: personnes.prenom,
            classeId: inscriptions.classeId,
            classe: classes.nom
          })
          .from(inscriptions)
          .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
          .innerJoin(classes, eq(classes.id, inscriptions.classeId))
          .where(
            and(inArray(inscriptions.classeId, epreuve.classeIds), eq(inscriptions.annee, epreuve.annee))
          )
          .orderBy(asc(classes.nom), asc(personnes.nom), asc(personnes.prenom))
      : [];

    const posees = new Map(
      (
        await base
          .select({
            id: notes.id,
            personneId: notes.personneId,
            valeur: notes.valeur,
            absent: notes.absent,
            correcteurId: notes.correcteurId
          })
          .from(notes)
          .where(eq(notes.devoirId, id))
      ).map((n) => [n.personneId, n])
    );

    /**
     * **La liste fermée des correcteurs, la même pour toutes les copies.**
     * Les copies s'anonymisent et se brassent avant correction : restreindre
     * à la classe de l'élève rendrait la saisie impossible (règle 26).
     */
    const possibles = epreuve.matiereId
      ? await correcteursPossibles(base, {
          matiereId: epreuve.matiereId,
          annee: epreuve.annee,
          classeIds: epreuve.classeIds
        })
      : [];

    /**
     * **Ce qui attend un arbitrage.** Une note contestée se signale sur sa
     * ligne : renvoyer le professeur ailleurs pour voir où en est sa demande
     * lui ferait tenir deux écrans pour une seule question.
     */
    const contestees = new Set(
      (
        await base
          .select({ noteId: rectifications.noteId })
          .from(rectifications)
          .innerJoin(notes, eq(notes.id, rectifications.noteId))
          .where(and(eq(notes.devoirId, id), eq(rectifications.etat, 'demandee')))
      ).map((r) => r.noteId)
    );

    /**
     * **Le calcul se montre, il ne se stocke pas** (règle 3).
     *
     * L'harmonisation dépend des extrêmes de l'épreuve : corriger une copie
     * déplace toute la classe. Un nombre écrit en base resterait celui
     * d'avant, et personne ne saurait dire lequel des deux est vrai. Il se
     * recalcule donc à chaque lecture — c'est ce qui le rend toujours juste.
     */
    const copies: Copie[] = eleves.map((e) => {
      const n = posees.get(e.personneId);
      return {
        personneId: e.personneId,
        valeur: n && n.valeur !== null ? Number(n.valeur) : null,
        absent: n?.absent ?? false
      };
    });

    const cible =
      epreuve.noteMin20 !== null && epreuve.noteMax20 !== null
        ? { min: Number(epreuve.noteMin20), max: Number(epreuve.noteMax20) }
        : null;

    const calcul = cible ? harmoniser(copies, cible) : null;
    const places = rangs(copies);
    const constatee = etendue(copies);

    const lignes = eleves.map((e) => {
      const note = posees.get(e.personneId);

      return {
        personneId: e.personneId,
        eleve: nomAffiche(e.prenom, e.nom),
        classe: e.classe,
        classeId: e.classeId,
        /** `null` : pas encore corrigé. Ce n'est pas la même chose qu'absent. */
        valeur: note?.valeur ?? null,
        absent: note?.absent ?? false,
        correcteurId: note?.correcteurId ?? null,
        /** `null` tant que rien n'est saisi : il n'y a alors rien à contester. */
        noteId: note?.id ?? null,
        contestee: note ? contestees.has(note.id) : false,
        /** Recalculée à chaque lecture, jamais stockée. */
        sur20:
          calcul?.ok && calcul.notes.has(e.personneId)
            ? pourAfficher(calcul.notes.get(e.personneId)!)
            : null,
        /** Un absent n'a pas de rang (règle 5). */
        rang: places.get(e.personneId) ?? null
      };
    });

    return NextResponse.json({
      devoir: {
        id: epreuve.id,
        libelle: epreuve.libelle,
        jour: epreuve.jour,
        matiere: epreuve.matiere,
        matiereCourt: epreuve.matiereCourt,
        bareme: epreuve.bareme,
        coefficient: epreuve.coefficient
      },
      lignes,
      /** Trois comptes, parce que trois états — et le vide n'est pas l'absence. */
      attendues: lignes.length,
      saisies: lignes.filter((l) => l.valeur !== null || l.absent).length,
      absents: lignes.filter((l) => l.absent).length,
      correcteurs: possibles.map((c) => ({
        personneId: c.personneId,
        qui: nomAffiche(c.prenom, c.nom)
      })),
      /**
       * **L'étendue constatée, et ce que l'harmonisation en fait.**
       *
       * Elle se montre même quand l'harmonisation refuse : c'est elle qui
       * explique le refus — une épreuve dont toutes les copies portent la
       * même note n'a rien à redresser.
       */
      etendue: constatee
        ? {
            min: pourAfficher(constatee.min),
            max: pourAfficher(constatee.max),
            moyenne: pourAfficher(constatee.moyenne),
            copies: constatee.copies
          }
        : null,
      cible,
      /** Nommé plutôt que tu : l'écran doit pouvoir dire pourquoi rien ne s'affiche. */
      refusDHarmonisation: calcul && !calcul.ok ? calcul.refus : null,
      peutSaisir: garde.peut('notes', 'saisir'),
      peutRectifier: garde.peut('notes', 'rectifier')
    });
  } catch (error) {
    logger.error('SIS : la feuille du devoir ne s’est pas lue', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

const nombre = (v: unknown): string | null => {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? String(v) : null;
  if (typeof v !== 'string') return null;

  const propre = v.trim().replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(propre) ? propre : null;
};

export async function PUT(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'notes', 'saisir', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const personneId = typeof corps.personneId === 'string' ? corps.personneId.trim() : '';

  try {
    const base = baseSis();
    const epreuve = await lEpreuve(base, id);
    if (!epreuve) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    if (!(await laRegarde(base, garde.adresse, tientLeTemps(garde), epreuve))) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }

    /**
     * **L'élève doit composer cette épreuve.** Sans ce contrôle, une note
     * pourrait se poser sur quelqu'un d'une autre classe — et elle entrerait
     * dans les extrêmes qui fixent l'échelle de tous les autres.
     */
    const [inscrit] = await base
      .select({ id: inscriptions.id })
      .from(inscriptions)
      .where(
        and(
          eq(inscriptions.personneId, personneId),
          inArray(inscriptions.classeId, epreuve.classeIds),
          eq(inscriptions.annee, epreuve.annee)
        )
      )
      .limit(1);

    if (!inscrit) return NextResponse.json({ error: 'hors_epreuve' }, { status: 409 });

    /**
     * **Qui saisit, quand il a une fiche.** L'administration applicative n'en
     * a pas, et le tableau des droits lui accorde pourtant la saisie : exiger
     * la fiche ici lui refuserait un droit qu'on lui a donné. La
     * responsabilité nominative est dans la trace, qui porte l'adresse.
     */
    const [scribe] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(eq(personnes.email, garde.adresse))
      .limit(1);

    /**
     * **Ce que le corps ne dit pas ne change pas.** Poser un correcteur
     * n'envoie que lui ; sans cette lecture, la note s'effacerait au passage —
     * l'absence d'un champ deviendrait un ordre de l'effacer.
     */
    const [avant] = await base
      .select({ valeur: notes.valeur, absent: notes.absent, correcteurId: notes.correcteurId })
      .from(notes)
      .where(and(eq(notes.devoirId, id), eq(notes.personneId, personneId)))
      .limit(1);

    const absent = corps.absent === undefined ? (avant?.absent ?? false) : corps.absent === true;
    const brute = corps.valeur === undefined ? (avant?.valeur ?? null) : corps.valeur;
    const vide = brute === null || brute === '';

    /**
     * **Le correcteur se prend dans la liste fermée.** Un nom hors liste est
     * un refus nommé : sans lui, n'importe qui se retrouverait correcteur, et
     * « ce que j'ai corrigé » montrerait à chacun ce qui ne le regarde pas.
     */
    const correcteurId =
      corps.correcteurId === undefined
        ? (avant?.correcteurId ?? null)
        : typeof corps.correcteurId === 'string' && corps.correcteurId.trim()
          ? corps.correcteurId.trim()
          : null;

    if (correcteurId) {
      if (!epreuve.matiereId) {
        return NextResponse.json({ error: 'matiere_manquante', champs: ['correcteurId'] }, { status: 409 });
      }

      const possibles = await correcteursPossibles(base, {
        matiereId: epreuve.matiereId,
        annee: epreuve.annee,
        classeIds: epreuve.classeIds
      });

      if (!possibles.some((c) => c.personneId === correcteurId)) {
        return NextResponse.json(
          { error: 'correcteur_hors_liste', champs: ['correcteurId'] },
          { status: 409 }
        );
      }
    }

    /**
     * **Effacer une saisie, c'est retirer la ligne** — et non poser un vide.
     * Une ligne sans valeur ni absence ne dirait rien, et la base la refuse
     * (contrainte `notes_absent_ou_notee`). Revenir à « pas encore corrigé »
     * est un état, pas une valeur.
     */
    if (!absent && vide) {
      await base.delete(notes).where(and(eq(notes.devoirId, id), eq(notes.personneId, personneId)));
      return NextResponse.json({ personneId, valeur: null, absent: false, correcteurId: null });
    }

    if (absent && !vide) {
      return NextResponse.json({ error: 'absent_ou_note', champs: ['valeur'] }, { status: 400 });
    }

    const valeur = absent ? null : nombre(brute);

    if (!absent && valeur === null) {
      return NextResponse.json({ error: 'valeur_invalide', champs: ['valeur'] }, { status: 400 });
    }

    await base
      .insert(notes)
      .values({
        id: crypto.randomUUID(),
        devoirId: id,
        personneId,
        valeur,
        absent,
        correcteurId,
        saisiePar: scribe?.id ?? null
      })
      .onConflictDoUpdate({
        target: [notes.devoirId, notes.personneId],
        set: { valeur, absent, correcteurId, saisiePar: scribe?.id ?? null }
      });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'note',
      objetId: id,
      detail: `${epreuve.libelle} — ${absent ? 'absent' : valeur}`
    });

    return NextResponse.json({ personneId, valeur, absent, correcteurId });
  } catch (error) {
    logger.error('SIS : la note n’a pas pu s’écrire', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
