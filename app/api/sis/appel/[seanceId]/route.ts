/**
 * L'appel d'une séance — la feuille, et sa validation.
 *
 * **On ne se prononce pas sur chaque élève.** Présent est l'état courant ;
 * seul l'absent se note (Sadik, 19 sept.). Trente cases pour trois absents,
 * c'est vingt-sept gestes inutiles.
 *
 * **Et rien ne s'écrit avant la validation.** Une coche qu'on pose puis qu'on
 * retire ne doit pas laisser de trace : la feuille se tient à l'écran, elle
 * part d'un seul geste. C'est ce geste qui date l'appel sur la séance — et
 * cette date est la seule chose qui distingue « tous présents » de « personne
 * n'a fait l'appel ».
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, groupesDeSerie, inscriptions, matieres, personnes, presences, seances } from '@/db/schema';
import { surLaFeuille } from '@/lib/sis/absences';
import { exigerEcran } from '@/lib/sis/garde';
import { dansLaPortee, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { reporterLAppelSurLesNotes } from '@/lib/sis/devoir-en-base';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';
import { cohortesDuCompte, elevesParCohorte, lireLeTableauDesCohortes } from '@/lib/sis/cohortes-portee';
import { groupeDeLInscription } from '@/lib/sis/groupes-de-serie';

/**
 * **Une colle n'appelle que son groupe** (0.22) : les élèves de la classe qui
 * portent le groupe de colle de la séance.
 */
const duGroupeDeColle = (s: { type: string; groupeColle: string | null; classeId: string; annee: string }) =>
  s.groupeColle
    ? inArray(
        inscriptions.personneId,
        // Cohortes ou inscription, selon la classe (0.14, lot 2) ; la série
        // de la nature de la séance — colle ou simulation (lot 6).
        baseSis()
          .select({ id: groupesDeSerie.personneId })
          .from(groupesDeSerie)
          .where(
            and(
              eq(groupesDeSerie.nature, s.type),
              eq(groupesDeSerie.classeId, s.classeId),
              eq(groupesDeSerie.annee, s.annee),
              eq(groupesDeSerie.groupe, s.groupeColle)
            )
          )
      )
    : undefined;

/**
 * **La séance d'une cohorte qu'il anime** (0.14, lot 3) : un colleur tient
 * la feuille de ses colles sans tenir la classe. Le groupe de la séance doit
 * être l'une de ses cohortes, et `rbac_cohortes` doit ouvrir l'action. Le
 * colleur d'une série l'anime toute (la rotation) : il ne tient pourtant que
 * **ses** séances — sauf animateur nommé de la cohorte.
 */
async function parSaCohorte(
  adresse: string,
  s: { cohorteId: string | null; colleurId: string | null; classeId: string; annee: string },
  action: string
) {
  if (!s.cohorteId) return false;
  const base = baseSis();
  const [[moi], tenues, tableau] = await Promise.all([
    base.select({ id: personnes.id }).from(personnes).where(eq(personnes.email, adresse)).limit(1),
    cohortesDuCompte(base, adresse, s.annee),
    lireLeTableauDesCohortes(base, 'absences')
  ]);
  const siennes = tenues.filter((c) => c.cohorteId === s.cohorteId && (c.source === 'nommee' || (!!moi && s.colleurId === moi.id)));
  return (elevesParCohorte(tableau, siennes, s.classeId, 'absences', action)?.size ?? 0) > 0;
}

async function laSeance(id: string) {
  const [s] = await baseSis()
    .select({
      id: seances.id,
      type: seances.type,
      classeId: seances.classeId,
      groupeId: seances.groupeId,
      groupeColle: seances.groupeColle,
      cohorteId: seances.cohorteId,
      colleurId: seances.colleurId,
      annee: seances.annee,
      debut: seances.debut,
      fin: seances.fin,
      appelLe: seances.appelLe,
      classe: classes.nom,
      matiere: matieres.nom
    })
    .from(seances)
    .leftJoin(classes, eq(classes.id, seances.classeId))
    .leftJoin(matieres, eq(matieres.id, seances.matiereId))
    .where(eq(seances.id, id))
    .limit(1);

  return s;
}

export async function GET(request: NextRequest, contexte: { params: Promise<{ seanceId: string }> }) {
  const verdict = await exigerEcran(request, 'absences', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const { seanceId } = await contexte.params;

  try {
    const seance = await laSeance(seanceId);
    // 404 et non 403 : le refus ne renseigne pas sur l'existence.
    if (!seance) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    /**
     * **La feuille d'appel se borne à ses classes.** Un professeur écrit
     * l'appel — c'est son métier — mais celui de *ses* classes. Sans ce
     * garde, la feuille de n'importe quelle classe se lisait, et s'écrivait,
     * avec une requête à la main : la liste nominative des élèves d'à côté,
     * et le pouvoir de les déclarer absents.
     *
     * Introuvable, et non refusé : c'est la règle du module, et elle vaut ici
     * plus qu'ailleurs — un refus confirmerait que la séance existe.
     */
    const portee = await porteeDeLaPersonne(baseSis(), verdict.garde.adresse, tientLeTemps(verdict.garde));
    if (!dansLaPortee(portee, seance.classeId) && !(await parSaCohorte(verdict.garde.adresse, seance, 'consulter'))) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }

    const base = baseSis();

    // La feuille, c'est la classe — et le groupe quand la séance n'en prend
    // qu'un : un TP de G1 ne demande pas de répondre de G2.
    const eleves = await base
      .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom, groupeTp: groupeDeLInscription('tp') })
      .from(inscriptions)
      .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
      .where(and(eq(inscriptions.classeId, seance.classeId), eq(inscriptions.annee, seance.annee), duGroupeDeColle(seance)))
      .orderBy(asc(personnes.nom), asc(personnes.prenom));

    const { concernes, sansGroupe } = surLaFeuille(eleves, seance.groupeId);

    const absents = new Set(
      (
        await base
          .select({ personneId: presences.personneId })
          .from(presences)
          .where(and(eq(presences.seanceId, seanceId), eq(presences.presence, 'absent')))
      ).map((p) => p.personneId)
    );

    return NextResponse.json({
      seance: {
        id: seance.id,
        classe: seance.classe,
        matiere: seance.matiere,
        groupe: seance.groupeId ?? seance.groupeColle,
        debut: seance.debut,
        fin: seance.fin,
        appelFait: !!seance.appelLe
      },
      eleves: concernes.map((e) => ({ id: e.id, nom: e.nom, prenom: e.prenom, absent: absents.has(e.id) })),
      /**
       * **Des inscrits qu'aucune feuille ne porte.** Sans groupe déclaré, ils
       * ne figurent ni en G1 ni en G2 : les taire les ferait disparaître de
       * l'appel sans que personne le sache.
       */
      sansGroupe,
      // **Appeler n'est pas « écrire l'écran »** : la scolarité justifie sans
      // jamais faire l'appel, et le professeur appelle sans jamais justifier.
      peutEcrire: verdict.garde.peut('absences', 'appeler')
    });
  } catch (error) {
    logger.error('SIS : la feuille d’appel a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

/** La validation : la liste des absents, et rien d'autre. */
export async function PUT(request: NextRequest, contexte: { params: Promise<{ seanceId: string }> }) {
  const verdict = await exigerEcran(request, 'absences', 'appeler', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { seanceId } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as { absents?: unknown };

  try {
    const seance = await laSeance(seanceId);
    if (!seance) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    /**
     * **La feuille d'appel se borne à ses classes.** Un professeur écrit
     * l'appel — c'est son métier — mais celui de *ses* classes. Sans ce
     * garde, la feuille de n'importe quelle classe se lisait, et s'écrivait,
     * avec une requête à la main : la liste nominative des élèves d'à côté,
     * et le pouvoir de les déclarer absents.
     *
     * Introuvable, et non refusé : c'est la règle du module, et elle vaut ici
     * plus qu'ailleurs — un refus confirmerait que la séance existe.
     */
    const portee = await porteeDeLaPersonne(baseSis(), verdict.garde.adresse, tientLeTemps(verdict.garde));
    if (!dansLaPortee(portee, seance.classeId) && !(await parSaCohorte(garde.adresse, seance, 'appeler'))) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }

    const base = baseSis();
    const [moi] = await base
      .select({ id: personnes.id })
      .from(personnes)
      .where(eq(personnes.email, garde.adresse))
      .limit(1);

    const voulus = (Array.isArray(corps.absents) ? corps.absents : []).filter(
      (v): v is string => typeof v === 'string' && v.length > 0
    );

    /**
     * **On ne note absent que qui est sur la feuille** — la classe, et le
     * **groupe** quand la séance n'en prend qu'un. Une liste venue de l'écran
     * ne fait pas foi sur qui appartient où.
     *
     * **Le groupe compte autant que la classe.** Sans lui, un élève de G2
     * pouvait être déclaré absent sur un TP de G1 : l'absence s'écrivait,
     * puis **n'apparaissait plus sur aucune feuille** — donc plus aucun écran
     * ne pouvait la retirer, pendant qu'elle continuait de compter au
     * récapitulatif et dans la pile à justifier.
     *
     * Le chemin n'est pas qu'une requête forgée : il suffit qu'un élève
     * change de groupe entre l'ouverture de la feuille et sa validation.
     */
    const inscrits = new Set(
      surLaFeuille(
        await base
          .select({ id: inscriptions.personneId, groupeTp: groupeDeLInscription('tp') })
          .from(inscriptions)
          .where(and(eq(inscriptions.classeId, seance.classeId), eq(inscriptions.annee, seance.annee), duGroupeDeColle(seance))),
        seance.groupeId
      ).concernes.map((i) => i.id)
    );

    const absents = [...new Set(voulus.filter((id) => inscrits.has(id)))];

    /** Les copies notées que l'appel contredit — rapportées, jamais écrasées. */
    let contredits: string[] = [];

    await base.transaction(async (tx) => {
      // La feuille se réécrit en entier : corriger un appel, c'est le refaire,
      // et ce qui n'y est plus redevient présent.
      await tx.delete(presences).where(eq(presences.seanceId, seanceId));

      if (absents.length > 0) {
        await tx.insert(presences).values(
          absents.map((personneId) => ({
            id: crypto.randomUUID(),
            seanceId,
            personneId,
            presence: 'absent',
            constateePar: moi?.id ?? null
          }))
        );
      }

      await tx
        .update(seances)
        .set({ appelLe: new Date(), appelPar: moi?.id ?? null })
        .where(eq(seances.id, seanceId));

      /**
       * **Si c'est un devoir, l'appel descend dans les notes** (règle 33).
       * La case à cocher de la feuille a disparu : l'appel est désormais la
       * seule plume sur l'absence, et une absence qui ne descendrait pas
       * laisserait la grille croire que la copie attend encore.
       */
      contredits = await reporterLAppelSurLesNotes(tx, { seanceId, absents });
    });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'seance',
      objetId: seanceId,
      detail: absents.length === 0 ? 'appel validé, aucun absent' : `appel validé, ${absents.length} absent(s)`
    });

    return NextResponse.json({
      absents: absents.length,
      /**
       * **Ce que l'appel n'a pas pu écrire** : des copies qui portent une
       * note alors qu'on déclare l'élève absent. On ne tranche pas à sa
       * place — effacer une correction serait pire que le désaccord.
       */
      copiesNotees: contredits.length
    });
  } catch (error) {
    logger.error('SIS : la validation de l’appel a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
