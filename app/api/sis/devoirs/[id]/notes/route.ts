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
import { sansLesDispenses } from '@/lib/sis/dispenses';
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
  rectifications,
  trimestres
} from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { etendueSurLesNotes, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { classesDeLaPeriode, correcteursPossibles, jugerLeDevoir } from '@/lib/sis/devoir-en-base';
import { fourchetteChangee, memeCopie, motifLu, MOTIF_REQUIS, noterLesCorrections, prevenirDeLaCorrection, type CopieChangee } from '@/lib/sis/note-rendue';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { noter } from '@/lib/sis/evenements';
import { faceJugeeLisible } from '@/lib/sis/devoir-corps';
import type { LigneImportee } from '@/lib/import/lecture';
import {
  cartesDeLaBase,
  nomDuCorrecteur,
  porterLeFichier,
  verifierLesNotes,
  type ContexteNotes
} from '@/lib/import/notes';
import { etendue, nombreOuRien, notesSur20, pourAfficher, rangsDeLEpreuve, type Copie } from '@/lib/sis/calcul';
import { nomAffiche } from '@/lib/sis/noms';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';
import { notesDuDevoirColles } from '@/lib/sis/devoir-colles';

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
      noteMax20: devoirs.noteMax20,
      source: devoirs.source,
      renduLe: devoirs.renduLe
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

    // Un élève dispensé de la matière ne compose pas (0.04.12).
    const inscrits = epreuve.classeIds.length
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
    const suivent = new Set((await sansLesDispenses(base, epreuve.annee, epreuve.matiereId, inscrits)).map((e) => e.personneId));

    const posees = new Map(
      (
        await base
          .select({
            id: notes.id,
            personneId: notes.personneId,
            valeur: notes.valeur,
            absent: notes.absent,
            sur20Fixee: notes.sur20Fixee,
            correcteurId: notes.correcteurId
          })
          .from(notes)
          .where(eq(notes.devoirId, id))
      ).map((n) => [n.personneId, n])
    );
    // Un dispensé n'est sur la feuille que par sa note décidée (0.13.8).
    const eleves = inscrits.filter((e) => suivent.has(e.personneId) || posees.get(e.personneId)?.sur20Fixee != null);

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
        absent: n?.absent ?? false,
        sur20Fixee: n && n.sur20Fixee !== null ? Number(n.sur20Fixee) : null
      };
    });

    const cible =
      epreuve.noteMin20 !== null && epreuve.noteMax20 !== null
        ? { min: Number(epreuve.noteMin20), max: Number(epreuve.noteMax20) }
        : null;

    // L'échelle commune (0.13.6) : la fourchette entière, sinon le barème, sinon le refus nommé.
    const calcul = notesSur20(copies, { bareme: nombreOuRien(epreuve.bareme), min: nombreOuRien(epreuve.noteMin20), max: nombreOuRien(epreuve.noteMax20) });
    const places = rangsDeLEpreuve(copies, calcul);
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
        /** Fixée à la main (0.13.7), hors du calcul des autres. */
        fixee: note?.sur20Fixee != null,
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
     * **Un devoir « Colles » tire ses notes des colles** : rien ne s'y saisit,
     * sauf pour l'élève qui n'a aucune colle notée sur le trimestre — la
     * direction lui pose alors sa note, éventuellement nulle (Sadik, 30 sept.).
     */
    if (epreuve.source === 'colles') {
      const roles = garde.session.roles;
      if (!roles.includes('superStaff') && !roles.includes('admin')) {
        return NextResponse.json({ error: 'notes_des_colles' }, { status: 409 });
      }
      const bornes = await base.select({ debut: trimestres.debut, fin: trimestres.fin, rang: trimestres.rang }).from(trimestres).where(eq(trimestres.annee, epreuve.annee));
      const { moyennes } = await notesDuDevoirColles(base, epreuve, epreuve.annee, bornes);
      if ((moyennes.get(personneId) ?? null) !== null) {
        return NextResponse.json({ error: 'note_de_colles_existe' }, { status: 409 });
      }
      if (corps.absent === true) return NextResponse.json({ error: 'absent_ou_note', champs: ['valeur'] }, { status: 400 });
      // Une moyenne de colles est sur 20.
      const posee = nombre(corps.valeur);
      if (posee !== null && Number(posee) > 20) return NextResponse.json({ error: 'moyenne_sur_20', champs: ['valeur'] }, { status: 400 });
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
    // Sur la colonne « Colle », la direction pose aussi la moyenne d'un dispensé (29 nov.).
    if (epreuve.source !== 'colles' && !(await sansLesDispenses(base, epreuve.annee, epreuve.matiereId, [{ personneId }])).length) {
      return NextResponse.json({ error: 'eleve_dispense' }, { status: 409 });
    }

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
    // **Une copie rendue ne redevient pas « pas encore corrigée »** (0.04.4) :
    // l'élève l'a lue, et l'épreuve ne se rend qu'entière.
    if (!absent && vide && epreuve.renduLe && avant) {
      return NextResponse.json({ error: 'copie_rendue', champs: ['valeur'] }, { status: 409 });
    }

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

    /**
     * **Une note rendue ne change pas sans motif** (0.04.4). Poser un
     * correcteur n'en demande pas : l'élève ne lit pas qui l'a corrigé.
     */
    const changee = epreuve.renduLe !== null && !memeCopie(avant ?? null, { valeur, absent });
    const motif = motifLu(corps.motif);
    if (changee && !motif) return NextResponse.json(MOTIF_REQUIS, { status: 400 });

    await base.transaction(async (tx) => {
      await tx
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
      if (changee && motif) {
        await noterLesCorrections(tx, { devoirId: id, copies: [{ personneId, avant: avant ?? null, apres: { valeur, absent } }], epreuve: false, motif, par: scribe?.id ?? null });
      }
    });

    if (changee && motif) {
      await prevenirDeLaCorrection(base, await getStalwartCredentials(request), { libelle: epreuve.libelle, motif, personneIds: [personneId], epreuve: null });
      await noter(base, { sorte: 'note_corrigee', acteur: garde.adresse, objet: 'devoir', objetId: id, classeIds: epreuve.classeIds, donnees: { libelle: epreuve.libelle, copies: 1, epreuve: false, motif } });
    }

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


/** Le contexte d'une épreuve pour ses cartes : ses élèves, leurs notes, ses correcteurs. */
async function contexteDesNotes(
  base: ReturnType<typeof baseSis>,
  epreuve: NonNullable<Awaited<ReturnType<typeof lEpreuve>>>,
  decide: boolean
): Promise<ContexteNotes> {
  const [eleves, posees, possibles] = await Promise.all([
    epreuve.classeIds.length
      ? base
          .select({
            personneId: personnes.id,
            code: personnes.codeInscription,
            nom: personnes.nom,
            prenom: personnes.prenom,
            classe: classes.nom
          })
          .from(inscriptions)
          .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
          .innerJoin(classes, eq(classes.id, inscriptions.classeId))
          .where(and(inArray(inscriptions.classeId, epreuve.classeIds), eq(inscriptions.annee, epreuve.annee)))
          .orderBy(asc(classes.nom), asc(personnes.nom), asc(personnes.prenom))
      : Promise.resolve([]),
    base
      .select({ personneId: notes.personneId, valeur: notes.valeur, absent: notes.absent, correcteurId: notes.correcteurId, sur20Fixee: notes.sur20Fixee })
      .from(notes)
      .where(eq(notes.devoirId, epreuve.id)),
    epreuve.matiereId
      ? correcteursPossibles(base, { matiereId: epreuve.matiereId, annee: epreuve.annee, classeIds: epreuve.classeIds })
      : Promise.resolve([])
  ]);
  // Un élève dispensé de la matière n'a pas de copie (0.04.12). La direction
  // lui décide une note (0.13.8) : il est sur la feuille, marqué ; pour les
  // autres, seulement s'il en a une.
  const suivent = new Set((await sansLesDispenses(base, epreuve.annee, epreuve.matiereId, eleves)).map((e) => e.personneId));
  const decidees = new Set(posees.filter((n) => n.sur20Fixee !== null).map((n) => n.personneId));
  return {
    eleves: eleves
      .filter((e) => suivent.has(e.personneId) || decide || decidees.has(e.personneId))
      .map((e) => ({ ...e, code: e.code ?? '', ...(suivent.has(e.personneId) ? {} : { dispense: true }) })),
    enBase: new Map(posees.map((n) => [n.personneId, { valeur: n.valeur, absent: n.absent, correcteurId: n.correcteurId, sur20Fixee: n.sur20Fixee }])),
    correcteurs: possibles,
    decide
  };
}

/** Des lignes reçues, réduites aux champs de la déclaration. */
function lignesRecues(brutes: unknown): LigneImportee[] {
  if (!Array.isArray(brutes)) return [];
  return brutes.slice(0, 2000).map((b, i) => {
    const l = (b ?? {}) as { id?: unknown; source?: unknown; valeurs?: Record<string, unknown> };
    const valeurs: Record<string, string> = {};
    for (const k of ['id', 'nom', 'prenom', 'note', 'correcteur']) {
      const v = l.valeurs?.[k];
      valeurs[k] = typeof v === 'string' ? v.slice(0, 200) : '';
    }
    // La note sur 20 fixée (0.13.7) : absente de la carte, elle reste telle qu'en base.
    if (typeof l.valeurs?.sur20 === 'string') valeurs.sur20 = l.valeurs.sur20.slice(0, 20);
    return { id: typeof l.id === 'string' ? l.id : String(i), source: typeof l.source === 'string' ? l.source : '', valeurs };
  });
}

/**
 * POST — **les cartes d'une épreuve : saisir, importer, enregistrer**
 * (chantier 0.13.1).
 *
 * - sans `cartes`, les cartes naissent de la base : une par élève ;
 * - avec `fichier`, ses lignes se portent sur les cartes ;
 * - sans `enregistrer`, rien ne s'écrit : chaque carte revient avec sa
 *   nature et ses erreurs ;
 * - avec, le réglage de l'épreuve et toutes les cartes sans erreur
 *   s'écrivent en une fois. **C'est le seul geste qui écrit** : corriger
 *   trente notes ne fait pas trente allers-retours vers la base.
 */
export async function POST(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'notes', 'saisir', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  try {
    const base = baseSis();
    const epreuve = await lEpreuve(base, id);
    if (!epreuve) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    if (!(await laRegarde(base, garde.adresse, tientLeTemps(garde), epreuve))) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }
    if (epreuve.source === 'colles') return NextResponse.json({ error: 'notes_des_colles' }, { status: 409 });

    // La direction décide des notes des absents et des dispensés (0.13.8).
    const decide = garde.session.roles.includes('superStaff') || garde.session.roles.includes('admin');
    let ctx = await contexteDesNotes(base, epreuve, decide);
    const eleves = new Map(ctx.eleves.map((e) => [e.personneId, e]));

    // Les cartes reçues : l'identité vient de la base, jamais du navigateur.
    const recues = lignesRecues(corps.cartes);
    let cartes: LigneImportee[] = recues.length
      ? recues.map((c) => {
          const e = eleves.get(c.id);
          return e ? { ...c, source: e.classe, valeurs: { ...c.valeurs, id: e.code, nom: e.nom, prenom: e.prenom } } : c;
        })
      : cartesDeLaBase(ctx);

    let erreursDuFichier = new Map<string, Record<string, string>>();
    const fichier = lignesRecues(corps.fichier);
    if (fichier.length) {
      const porte = porterLeFichier(cartes, fichier, ctx);
      cartes = porte.cartes;
      erreursDuFichier = porte.erreurs;
    }

    const brut = (corps.reglage ?? {}) as Record<string, unknown>;
    const face = faceJugeeLisible({
      bareme: brut.bareme === undefined ? epreuve.bareme : brut.bareme,
      coefficient: epreuve.coefficient,
      noteMin20: brut.noteMin20 === undefined ? epreuve.noteMin20 : brut.noteMin20,
      noteMax20: brut.noteMax20 === undefined ? epreuve.noteMax20 : brut.noteMax20
    });
    const bareme = face.ok ? (face.face.bareme === null ? null : Number(face.face.bareme)) : epreuve.bareme === null ? null : Number(epreuve.bareme);

    let verdicts = verifierLesNotes(cartes, ctx, bareme, erreursDuFichier);
    let ecrites = 0;

    if (corps.enregistrer === true) {
      if (!face.ok) return NextResponse.json({ error: face.erreur, champs: face.champs }, { status: 400 });

      const [scribe] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.email, garde.adresse)).limit(1);
      const aEcrire = verdicts.filter((v) => v.ecriture && Object.keys(v.erreurs).length === 0);
      const aEffacer = verdicts.filter((v) => v.efface && Object.keys(v.erreurs).length === 0).map((v) => v.id);

      /**
       * **Une épreuve rendue ne change pas sans motif** (0.04.4) : ni une
       * copie, ni la fourchette, qui déplace la note de tous. Un seul motif
       * par enregistrement, demandé avant que rien ne s'écrive.
       */
      const changees: CopieChangee[] = epreuve.renduLe
        ? aEcrire
            .map((v): CopieChangee => ({ personneId: v.id, avant: ctx.enBase.get(v.id) ?? null, apres: { valeur: v.ecriture!.valeur, absent: v.ecriture!.absent, sur20Fixee: v.ecriture!.sur20Fixee } }))
            .filter((c) => !memeCopie(c.avant, c.apres))
            .concat(aEffacer.map((personneId) => ({ personneId, avant: ctx.enBase.get(personneId) ?? null, apres: null })))
        : [];
      const deLEpreuve = epreuve.renduLe !== null && fourchetteChangee(epreuve, face.face);
      const motif = motifLu(corps.motif);
      if ((changees.length || deLEpreuve) && !motif) return NextResponse.json(MOTIF_REQUIS, { status: 400 });

      await base.transaction(async (tx) => {
        await jugerLeDevoir(tx, id, face.face);
        if (motif && (changees.length || deLEpreuve)) {
          await noterLesCorrections(tx, { devoirId: id, copies: changees, epreuve: deLEpreuve, motif, par: scribe?.id ?? null });
        }
        for (const v of aEcrire) {
          const e = v.ecriture!;
          await tx
            .insert(notes)
            .values({ id: crypto.randomUUID(), devoirId: id, personneId: v.id, ...e, saisiePar: scribe?.id ?? null })
            .onConflictDoUpdate({ target: [notes.devoirId, notes.personneId], set: { ...e, saisiePar: scribe?.id ?? null } });
        }
        if (aEffacer.length) await tx.delete(notes).where(and(eq(notes.devoirId, id), inArray(notes.personneId, aEffacer)));
      });
      ecrites = aEcrire.length + aEffacer.length;

      if (ecrites > 0) {
        await noter(base, {
          sorte: 'notes_saisies',
          acteur: garde.adresse,
          objet: 'devoir',
          objetId: id,
          classeIds: epreuve.classeIds,
          donnees: { libelle: epreuve.libelle, copies: ecrites, chemin: fichier.length ? 'import' : 'saisie' }
        });
      }

      if (motif && (changees.length || deLEpreuve)) {
        await noter(base, {
          sorte: 'note_corrigee',
          acteur: garde.adresse,
          objet: 'devoir',
          objetId: id,
          classeIds: epreuve.classeIds,
          donnees: { libelle: epreuve.libelle, copies: changees.length, epreuve: deLEpreuve, motif }
        });
        await prevenirDeLaCorrection(base, await getStalwartCredentials(request), {
          libelle: epreuve.libelle,
          motif,
          personneIds: changees.map((c) => c.personneId),
          epreuve: deLEpreuve ? { classeIds: epreuve.classeIds, annee: epreuve.annee } : null
        });
      }

      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'note',
        objetId: id,
        detail: `${epreuve.libelle} — ${ecrites} copie(s) enregistrée(s)${fichier.length ? ', par import' : ', par saisie'}`
      });

      // Ce qui est écrit se relit de la base ; ce qui est en erreur reste tel
      // que l'utilisateur l'a laissé, pour qu'il le corrige.
      ctx = await contexteDesNotes(base, epreuve, decide);
      const fautives = new Map(verdicts.filter((v) => Object.keys(v.erreurs).length).map((v) => [v.id, true]));
      const relues = cartesDeLaBase(ctx);
      cartes = [
        ...cartes.filter((c) => fautives.has(c.id) && !eleves.has(c.id)),
        ...relues.map((r) => (fautives.has(r.id) ? cartes.find((c) => c.id === r.id) ?? r : r))
      ];
      verdicts = verifierLesNotes(cartes, ctx, bareme, new Map([...erreursDuFichier].filter(([k]) => fautives.has(k))));
    }

    const parId = new Map(verdicts.map((v) => [v.id, v]));
    return NextResponse.json({
      reglage: face.ok
        ? { bareme: face.face.bareme, noteMin20: face.face.noteMin20, noteMax20: face.face.noteMax20 }
        : { bareme: brut.bareme ?? epreuve.bareme, noteMin20: brut.noteMin20 ?? epreuve.noteMin20, noteMax20: brut.noteMax20 ?? epreuve.noteMax20 },
      reglageErreur: face.ok ? null : { erreur: face.erreur, champs: face.champs },
      correcteurs: ctx.correcteurs.map(nomDuCorrecteur),
      /** Les dispensés de la feuille, et si l'on décide de leurs notes et de celles des absents (0.13.8). */
      dispenses: ctx.eleves.filter((e) => e.dispense).map((e) => e.personneId),
      decide: ctx.decide === true,
      cartes: cartes.map((c) => ({ ...c, nature: parId.get(c.id)?.nature, erreurs: parId.get(c.id)?.erreurs ?? {} })),
      ecrites
    });
  } catch (error) {
    logger.error('SIS : la feuille n’a pas pu s’enregistrer', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
