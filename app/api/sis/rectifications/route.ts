/**
 * **Les demandes de rectification — le professeur signale, la scolarité
 * tranche** (règle 2).
 *
 * `POST` dépose une demande sur une note. `GET` rend celles qui attendent.
 * L'arbitrage lui-même est ailleurs (`/[id]`), parce que ce n'est pas le même
 * geste ni la même personne.
 *
 * **Il ne perd pas la vue, il perd la plume.** Le professeur qui voit une note
 * fausse ne la corrige pas : deux personnes qui corrigent la même note
 * finissent par se contredire, et le conflit se règle entre humains, pas entre
 * versions.
 *
 * **La note ne bouge pas tant que rien n'est tranché.** Garder deux valeurs
 * obligerait tout ce qui lit une note — moyenne, rang, bulletin — à choisir
 * laquelle compte.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq } from 'drizzle-orm';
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
import { classesDeLaPeriode } from '@/lib/sis/devoir-en-base';
import { nomAffiche } from '@/lib/sis/noms';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

/** La note visée, avec ce qu'il faut pour savoir qui a le droit d'en parler. */
async function laNote(base: ReturnType<typeof baseSis>, noteId: string) {
  const [ligne] = await base
    .select({
      id: notes.id,
      devoirId: notes.devoirId,
      personneId: notes.personneId,
      valeur: notes.valeur,
      absent: notes.absent,
      periodeId: devoirs.periodeId,
      libelle: periodes.libelle,
      jour: periodes.debutLe,
      eleveNom: personnes.nom,
      elevePrenom: personnes.prenom
    })
    .from(notes)
    .innerJoin(devoirs, eq(devoirs.id, notes.devoirId))
    .innerJoin(periodes, eq(periodes.id, devoirs.periodeId))
    .innerJoin(personnes, eq(personnes.id, notes.personneId))
    .where(eq(notes.id, noteId))
    .limit(1);

  return ligne ?? null;
}

const nombre = (v: unknown): string | null => {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? String(v) : null;
  if (typeof v !== 'string') return null;

  const propre = v.trim().replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(propre) ? propre : null;
};

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'notes', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;

  try {
    const base = baseSis();
    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));
    const tableau = await liensDeLEcran(base, 'notes');

    const lignes = await base
      .select({
        id: rectifications.id,
        noteId: rectifications.noteId,
        etat: rectifications.etat,
        valeurProposee: rectifications.valeurProposee,
        absentPropose: rectifications.absentPropose,
        motif: rectifications.motif,
        demandeeLe: rectifications.demandeeLe,
        valeur: notes.valeur,
        absent: notes.absent,
        devoirId: notes.devoirId,
        periodeId: devoirs.periodeId,
        renduLe: devoirs.renduLe,
        libelle: periodes.libelle,
        jour: periodes.debutLe,
        matiere: matieres.nomCourt,
        elevePersonneId: notes.personneId,
        eleveNom: personnes.nom,
        elevePrenom: personnes.prenom,
        classe: classes.nom,
        classeId: inscriptions.classeId,
        parNom: rectifications.demandeePar
      })
      .from(rectifications)
      .innerJoin(notes, eq(notes.id, rectifications.noteId))
      .innerJoin(devoirs, eq(devoirs.id, notes.devoirId))
      .innerJoin(periodes, eq(periodes.id, devoirs.periodeId))
      .leftJoin(matieres, eq(matieres.id, periodes.matiereId))
      .innerJoin(personnes, eq(personnes.id, notes.personneId))
      .innerJoin(
        inscriptions,
        and(eq(inscriptions.personneId, notes.personneId), eq(inscriptions.annee, periodes.annee))
      )
      .innerJoin(classes, eq(classes.id, inscriptions.classeId))
      .where(eq(rectifications.etat, 'demandee'))
      .orderBy(asc(rectifications.demandeeLe));

    // La portée s'applique aussi aux demandes : on ne lit pas un désaccord sur
    // une classe qu'on ne regarde pas.
    const siennes = lignes.filter(
      (l) => etendueSurLesNotes(tableau, portee, l.classeId, l.jour) === 'classe'
    );

    const demandeurs = new Map(
      (await base.select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom }).from(personnes)).map(
        (p) => [p.id, nomAffiche(p.prenom, p.nom)]
      )
    );

    return NextResponse.json({
      rectifications: siennes.map((l) => ({
        id: l.id,
        devoirId: l.devoirId,
        libelle: l.libelle,
        jour: l.jour,
        matiere: l.matiere,
        classe: l.classe,
        eleve: nomAffiche(l.elevePrenom, l.eleveNom),
        actuelle: l.absent ? null : l.valeur,
        actuelleAbsente: l.absent,
        proposee: l.absentPropose ? null : l.valeurProposee,
        proposeeAbsente: l.absentPropose,
        /** L'élève a lu la note (0.04.4) : l'accepter demande un motif pour lui. */
        rendue: l.renduLe !== null,
        motif: l.motif,
        par: demandeurs.get(l.parNom) ?? '—',
        demandeeLe: l.demandeeLe
      })),
      peutTrancher: garde.peut('notes', 'saisir'),
      peutDemander: garde.peut('notes', 'rectifier')
    });
  } catch (error) {
    logger.error('SIS : les rectifications ne se sont pas lues', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'notes', 'rectifier', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const noteId = typeof corps.noteId === 'string' ? corps.noteId.trim() : '';

  try {
    const base = baseSis();
    const note = await laNote(base, noteId);

    // 404 et non 403 : le refus ne renseigne pas sur l'existence.
    if (!note) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));
    const tableau = await liensDeLEcran(base, 'notes');
    const cibles = await classesDeLaPeriode(base, note.periodeId);

    if (!cibles.some((c) => etendueSurLesNotes(tableau, portee, c, note.jour) === 'classe')) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }

    const absentPropose = corps.absentPropose === true;
    const valeurProposee = absentPropose ? null : nombre(corps.valeurProposee);

    // **Ce qui est demandé s'écrit.** Sans valeur proposée, la scolarité
    // devrait rappeler pour savoir quoi mettre, et l'écrit ne servirait à rien.
    if (!absentPropose && valeurProposee === null) {
      return NextResponse.json({ error: 'valeur_invalide', champs: ['valeurProposee'] }, { status: 400 });
    }

    /**
     * Demander ce qui est déjà là n'est pas un désaccord.
     *
     * **La comparaison est numérique, pas textuelle** : la base rend
     * `11.00` là où le professeur tape `11`, et les comparer comme des chaînes
     * laissait passer une demande qui ne demandait rien.
     */
    const memeNote =
      valeurProposee === null || note.valeur === null
        ? valeurProposee === note.valeur
        : Number(valeurProposee) === Number(note.valeur);

    if (absentPropose === note.absent && memeNote) {
      return NextResponse.json({ error: 'rien_a_rectifier' }, { status: 409 });
    }

    const [enAttente] = await base
      .select({ id: rectifications.id })
      .from(rectifications)
      .where(and(eq(rectifications.noteId, noteId), eq(rectifications.etat, 'demandee')))
      .limit(1);

    // **Une seule demande en attente par note** : deux demandes concurrentes
    // rendraient l'arbitrage ambigu — laquelle accepte-t-on ?
    if (enAttente) return NextResponse.json({ error: 'deja_demandee' }, { status: 409 });

    /**
     * **Signaler est nominatif, et ici la fiche est indispensable** — à la
     * différence de `notes.saisie_par`, qu'on a rendue facultative.
     *
     * Une note saisie sans fiche reste imputable : la trace porte l'adresse.
     * Une **demande** sans auteur, elle, est une demande à laquelle la
     * scolarité ne peut pas répondre — c'est une négociation, et elle a deux
     * parties.
     *
     * Le contrôle vient **après** celui de la forme : une demande mal formée
     * se refuse sur sa forme, quel que soit l'expéditeur.
     */
    const [moi] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(eq(personnes.email, garde.adresse))
      .limit(1);

    if (!moi) return NextResponse.json({ error: 'sans_fiche' }, { status: 409 });

    const id = crypto.randomUUID();

    await base.insert(rectifications).values({
      id,
      noteId,
      demandeePar: moi.id,
      valeurProposee,
      absentPropose,
      motif: typeof corps.motif === 'string' ? corps.motif.trim() || null : null
    });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'rectification',
      objetId: id,
      detail:
        `« ${note.libelle} » — ${nomAffiche(note.elevePrenom, note.eleveNom)} : ` +
        `${note.absent ? 'absent' : note.valeur} → ${absentPropose ? 'absent' : valeurProposee}`
    });

    return NextResponse.json({ id, etat: 'demandee' }, { status: 201 });
  } catch (error) {
    logger.error('SIS : la rectification n’a pas pu se demander', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
