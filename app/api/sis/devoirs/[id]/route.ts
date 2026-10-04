/**
 * PATCH /api/sis/devoirs/[id] — ce que l'écran des devoirs décide.
 *
 * **Le coefficient ne se règle pas à l'agenda.** L'agenda programme du temps ;
 * ce qui **juge** — le poids d'un devoir dans la moyenne de sa matière — se
 * règle là où l'on juge. La matière, elle, reste de l'événement : elle est
 * connue dès la programmation et ne se corrige pas ici.
 *
 * **Le barème s'y saisit aussi**, une fois le sujet écrit et les copies
 * rendues. Il est purement informatif : l'harmonisation lit les extrêmes
 * effectifs de l'épreuve, jamais lui.
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { devoirs, notes, periodes, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { faceJugeeLisible } from '@/lib/sis/devoir-corps';
import { jugerLeDevoir } from '@/lib/sis/devoir-en-base';
import { etendueSurLesNotes, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { classesDeLaPeriode } from '@/lib/sis/devoir-en-base';
import { tracer } from '@/lib/sis/trace';
import { fourchetteChangee, motifLu, MOTIF_REQUIS, noterLesCorrections, prevenirDeLaCorrection } from '@/lib/sis/note-rendue';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { noter } from '@/lib/sis/evenements';
import { logger } from '@/lib/logger';

export async function PATCH(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'notes', 'saisir', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  try {
    const base = baseSis();

    const [devoir] = await base
      .select({
        id: devoirs.id,
        periodeId: devoirs.periodeId,
        libelle: periodes.libelle,
        jour: periodes.debutLe,
        bareme: devoirs.bareme,
        coefficient: devoirs.coefficient,
        noteMin20: devoirs.noteMin20,
        noteMax20: devoirs.noteMax20,
        source: devoirs.source,
        renduLe: devoirs.renduLe,
        annee: periodes.annee
      })
      .from(devoirs)
      .innerJoin(periodes, eq(periodes.id, devoirs.periodeId))
      .where(eq(devoirs.id, id))
      .limit(1);

    // 404 et non 403 : le refus ne renseigne pas sur l'existence.
    if (!devoir) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    /**
     * **Hors portée, on refuse — et de la même façon.** Qui ne voit pas le
     * devoir ne le règle pas ; répondre 404 ici comme ailleurs évite que le
     * code de retour dise ce que la réponse tait.
     */
    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));

    if (!portee.toutes) {
      const tableau = await liensDeLEcran(base, 'notes');
      const cibles = await classesDeLaPeriode(base, devoir.periodeId);
      const sienne = cibles.some(
        (c) => etendueSurLesNotes(tableau, portee, c, devoir.jour) === 'classe'
      );

      if (!sienne) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }

    /**
     * **La source des notes** (0.22, lot 9) : `colles` tire les notes des
     * évaluations de colle. Refusée sur un devoir déjà noté : ses copies
     * saisies resteraient en base sans plus compter nulle part.
     */
    if (corps.source !== undefined) {
      if (corps.source !== null && corps.source !== 'colles') {
        return NextResponse.json({ error: 'source_inconnue', champs: ['source'] }, { status: 400 });
      }
      if (corps.source === 'colles' && devoir.source !== 'colles') {
        const [notee] = await base.select({ id: notes.id }).from(notes).where(eq(notes.devoirId, id)).limit(1);
        if (notee) return NextResponse.json({ error: 'devoir_deja_note', champs: ['source'] }, { status: 409 });
      }
      await base.update(devoirs).set({ source: corps.source as 'colles' | null }).where(eq(devoirs.id, id));
    }

    // Ce que le corps ne dit pas ne change pas : régler un coefficient ne doit
    // pas effacer un barème déjà saisi, ni une fourchette déjà posée.
    const face = faceJugeeLisible({
      bareme: corps.bareme === undefined ? devoir.bareme : corps.bareme,
      coefficient: corps.coefficient === undefined ? devoir.coefficient : corps.coefficient,
      noteMin20: corps.noteMin20 === undefined ? devoir.noteMin20 : corps.noteMin20,
      noteMax20: corps.noteMax20 === undefined ? devoir.noteMax20 : corps.noteMax20
    });

    if (!face.ok) {
      return NextResponse.json({ error: face.erreur, champs: face.champs }, { status: 400 });
    }

    /**
     * **La fourchette d'une épreuve rendue** déplace la note de tous ses
     * élèves (0.04, règle 4) : elle ne change pas sans motif, et ce motif va
     * à chacun (0.04.4). Le barème et le coefficient ne touchent à aucune
     * note sur 20.
     */
    const deLEpreuve = devoir.renduLe !== null && fourchetteChangee(devoir, face.face);
    const motif = motifLu(corps.motif);
    if (deLEpreuve && !motif) return NextResponse.json(MOTIF_REQUIS, { status: 400 });

    const [scribe] = deLEpreuve
      ? await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.email, garde.adresse)).limit(1)
      : [];
    await base.transaction(async (tx) => {
      await jugerLeDevoir(tx, id, face.face);
      if (deLEpreuve && motif) {
        await noterLesCorrections(tx, { devoirId: id, copies: [], epreuve: true, motif, par: scribe?.id ?? null });
      }
    });
    if (deLEpreuve && motif) {
      const classeIds = await classesDeLaPeriode(base, devoir.periodeId);
      await noter(base, { sorte: 'note_corrigee', acteur: garde.adresse, objet: 'devoir', objetId: id, classeIds, donnees: { libelle: devoir.libelle, copies: 0, epreuve: true, motif } });
      await prevenirDeLaCorrection(base, await getStalwartCredentials(request), {
        libelle: devoir.libelle,
        motif,
        personneIds: [],
        epreuve: { classeIds, annee: devoir.annee }
      });
    }

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'devoir',
      objetId: id,
      detail: `« ${devoir.libelle} » — coefficient ${face.face.coefficient}, barème ${face.face.bareme ?? '—'}${corps.source !== undefined ? `, notes ${corps.source === 'colles' ? 'des colles' : 'saisies'}` : ''}`
    });

    return NextResponse.json({ id, ...face.face, source: corps.source === undefined ? devoir.source : corps.source });
  } catch (error) {
    logger.error('SIS : le devoir n’a pas pu se régler', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
