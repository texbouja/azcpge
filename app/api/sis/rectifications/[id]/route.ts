/**
 * **L'arbitrage d'une demande de rectification** (règle 2).
 *
 * La scolarité tranche : elle **accepte** — et la note prend la valeur
 * demandée — ou elle **refuse**, et la note ne bouge pas. Dans les deux cas la
 * demande reste : c'est la trace du désaccord, et elle se relit.
 *
 * **Un arbitrage n'est pas une saisie ordinaire.** Il se fait sous le droit
 * `notes.saisir`, comme la note elle-même — celui qui n'a pas la plume ne
 * tranche pas ce qu'elle écrit.
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { devoirs, notes, periodes, personnes, rectifications } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { etendueSurLesNotes, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { classesDeLaPeriode } from '@/lib/sis/devoir-en-base';
import { tracer } from '@/lib/sis/trace';
import { memeCopie, motifLu, MOTIF_REQUIS, noterLesCorrections, prevenirDeLaCorrection } from '@/lib/sis/note-rendue';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { noter } from '@/lib/sis/evenements';
import { logger } from '@/lib/logger';

export async function PUT(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'notes', 'saisir', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as { accepter?: unknown; motif?: unknown };

  if (typeof corps.accepter !== 'boolean') {
    return NextResponse.json({ error: 'verdict_manquant', champs: ['accepter'] }, { status: 400 });
  }

  const accepter = corps.accepter;

  try {
    const base = baseSis();

    const [demande] = await base
      .select({
        id: rectifications.id,
        noteId: rectifications.noteId,
        etat: rectifications.etat,
        valeurProposee: rectifications.valeurProposee,
        absentPropose: rectifications.absentPropose,
        periodeId: devoirs.periodeId,
        devoirId: devoirs.id,
        renduLe: devoirs.renduLe,
        personneId: notes.personneId,
        valeur: notes.valeur,
        absent: notes.absent,
        libelle: periodes.libelle,
        jour: periodes.debutLe
      })
      .from(rectifications)
      .innerJoin(notes, eq(notes.id, rectifications.noteId))
      .innerJoin(devoirs, eq(devoirs.id, notes.devoirId))
      .innerJoin(periodes, eq(periodes.id, devoirs.periodeId))
      .where(eq(rectifications.id, id))
      .limit(1);

    // 404 et non 403 : le refus ne renseigne pas sur l'existence.
    if (!demande) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));
    const tableau = await liensDeLEcran(base, 'notes');
    const cibles = await classesDeLaPeriode(base, demande.periodeId);

    if (
      !portee.toutes &&
      !cibles.some((c) => etendueSurLesNotes(tableau, portee, c, demande.jour) === 'classe')
    ) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }

    /**
     * **Une demande ne se tranche qu'une fois.** Rouvrir un arbitrage rendu
     * effacerait qui a décidé quoi — et la trace du désaccord est ce que cette
     * table protège.
     */
    if (demande.etat !== 'demandee') {
      return NextResponse.json({ error: 'deja_tranchee', etat: demande.etat }, { status: 409 });
    }

    const [moi] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(eq(personnes.email, garde.adresse))
      .limit(1);

    /**
     * **Accepter sur une épreuve rendue, c'est corriger une note lue** :
     * l'élève en reçoit le motif (0.04.4). Celui du professeur s'adresse à la
     * scolarité ; celui-ci s'écrit pour l'élève.
     */
    const apres = { valeur: demande.valeurProposee, absent: demande.absentPropose };
    const changee = accepter && demande.renduLe !== null && !memeCopie({ valeur: demande.valeur, absent: demande.absent }, apres);
    const motif = motifLu(corps.motif);
    if (changee && !motif) return NextResponse.json(MOTIF_REQUIS, { status: 400 });

    await base.transaction(async (tx) => {
      if (changee && motif) {
        await noterLesCorrections(tx, {
          devoirId: demande.devoirId,
          copies: [{ personneId: demande.personneId, avant: { valeur: demande.valeur, absent: demande.absent }, apres }],
          epreuve: false,
          motif,
          par: moi?.id ?? null
        });
      }
      await tx
        .update(rectifications)
        .set({
          etat: accepter ? 'acceptee' : 'refusee',
          trancheePar: moi?.id ?? null,
          trancheeLe: sql`now()`
        })
        .where(eq(rectifications.id, id));

      // **La note ne bouge que sur une acceptation.** Un refus laisse tout en
      // place : c'est ce qui rend l'arbitrage lisible après coup.
      if (accepter) {
        await tx
          .update(notes)
          .set({
            valeur: demande.valeurProposee,
            absent: demande.absentPropose,
            saisiePar: moi?.id ?? null
          })
          .where(eq(notes.id, demande.noteId));
      }
    });

    if (changee && motif) {
      await prevenirDeLaCorrection(base, await getStalwartCredentials(request), { libelle: demande.libelle, motif, personneIds: [demande.personneId], epreuve: null });
      await noter(base, { sorte: 'note_corrigee', acteur: garde.adresse, objet: 'devoir', objetId: demande.devoirId, classeIds: cibles, donnees: { libelle: demande.libelle, copies: 1, epreuve: false, motif } });
    }

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'rectification',
      objetId: id,
      detail: `« ${demande.libelle} » — demande ${accepter ? 'acceptée' : 'refusée'}`
    });

    return NextResponse.json({ id, etat: accepter ? 'acceptee' : 'refusee' });
  } catch (error) {
    logger.error('SIS : la rectification n’a pas pu se trancher', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
