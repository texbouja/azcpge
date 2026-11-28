/**
 * **Rendre une épreuve** (chantier 0.04.4) — le geste après lequel l'élève lit
 * sa note.
 *
 * Il se fait sur l'épreuve entière, toutes classes ensemble : la note sur 20
 * se calcule sur toute l'épreuve (0.04, règle 4), elle ne peut paraître que
 * toute à la fois. Il se fait sous `notes › saisir` — qui tient la plume rend
 * (Sadik, 4 oct.) —, une fois toutes les copies saisies, et ne se reprend
 * pas : une erreur se corrige ensuite avec un motif.
 */
import { sansLesDispenses } from '@/lib/sis/dispenses';
import { NextRequest, NextResponse } from 'next/server';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { devoirs, inscriptions, notes, periodes, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { classesDeLaPeriode } from '@/lib/sis/devoir-en-base';
import { etendueSurLesNotes, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { tracer } from '@/lib/sis/trace';
import { noter } from '@/lib/sis/evenements';
import { logger } from '@/lib/logger';

export async function POST(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'notes', 'saisir', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;

  try {
    const base = baseSis();
    const [devoir] = await base
      .select({
        id: devoirs.id,
        periodeId: devoirs.periodeId,
        libelle: periodes.libelle,
        jour: periodes.debutLe,
        annee: periodes.annee,
        matiereId: periodes.matiereId,
        noteMin20: devoirs.noteMin20,
        noteMax20: devoirs.noteMax20,
        bareme: devoirs.bareme,
        source: devoirs.source,
        renduLe: devoirs.renduLe
      })
      .from(devoirs)
      .innerJoin(periodes, eq(periodes.id, devoirs.periodeId))
      .where(eq(devoirs.id, id))
      .limit(1);

    // 404 et non 403 : le refus ne renseigne pas sur l'existence.
    if (!devoir) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const classeIds = await classesDeLaPeriode(base, devoir.periodeId);
    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));
    if (!portee.toutes) {
      const tableau = await liensDeLEcran(base, 'notes');
      if (!classeIds.some((c) => etendueSurLesNotes(tableau, portee, c, devoir.jour) === 'classe')) {
        return NextResponse.json({ error: 'introuvable' }, { status: 404 });
      }
    }

    // Les notes des colles se lisent à mesure : elles n'ont rien à rendre.
    if (devoir.source === 'colles') return NextResponse.json({ error: 'notes_des_colles' }, { status: 409 });
    if (devoir.renduLe) return NextResponse.json({ error: 'deja_rendue', renduLe: devoir.renduLe }, { status: 409 });

    // Sans échelle, aucune note n'est sur 20 : l'élève ne lirait rien. La fourchette entière,
    // ou à défaut le barème, suffit (0.13.6).
    if ((devoir.noteMin20 === null || devoir.noteMax20 === null) && devoir.bareme === null) {
      return NextResponse.json({ error: 'echelle_manquante', champs: ['bareme', 'noteMin20', 'noteMax20'] }, { status: 409 });
    }

    /**
     * **Toutes les copies d'abord** (Sadik, 4 oct.) : une copie saisie après
     * le rendu déplacerait les extrêmes, donc la note de tous.
     */
    // Un élève dispensé de la matière n'a pas de copie à attendre (0.04.12).
    const eleves = await sansLesDispenses(
      base,
      devoir.annee,
      devoir.matiereId,
      classeIds.length
        ? await base
            .select({ personneId: inscriptions.personneId })
            .from(inscriptions)
            .where(and(inArray(inscriptions.classeId, classeIds), eq(inscriptions.annee, devoir.annee)))
        : []
    );
    const attendues = new Set(eleves.map((e) => e.personneId)).size;
    const [{ saisies }] = attendues
      ? await base
          .select({ saisies: sql<number>`count(*)::int` })
          .from(notes)
          .where(and(eq(notes.devoirId, id), inArray(notes.personneId, [...new Set(eleves.map((e) => e.personneId))])))
      : [{ saisies: 0 }];
    if (attendues === 0 || saisies < attendues) {
      return NextResponse.json({ error: 'copies_manquantes', saisies, attendues }, { status: 409 });
    }

    const [moi] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.email, garde.adresse)).limit(1);
    const [rendu] = await base
      .update(devoirs)
      .set({ renduLe: sql`now()`, renduPar: moi?.id ?? null })
      .where(and(eq(devoirs.id, id), isNull(devoirs.renduLe)))
      .returning({ renduLe: devoirs.renduLe });
    if (!rendu) return NextResponse.json({ error: 'deja_rendue' }, { status: 409 });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'devoir',
      objetId: id,
      detail: `« ${devoir.libelle} » — rendue (${saisies} copie(s))`
    });

    await noter(base, {
      sorte: 'epreuve_rendue',
      acteur: garde.adresse,
      objet: 'devoir',
      objetId: id,
      classeIds,
      donnees: { libelle: devoir.libelle, copies: saisies }
    });

    return NextResponse.json({ id, renduLe: rendu.renduLe });
  } catch (error) {
    logger.error('SIS : l’épreuve n’a pas pu se rendre', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
