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
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, cohortes, devoirs, inscriptions, matieres, notes, personnes, presences, seances, tipeFeuilles } from '@/db/schema';
import { surLaFeuille } from '@/lib/sis/absences';
import { exigerEcran } from '@/lib/sis/garde';
import { dansLaPortee, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { reporterLAppelSurLesNotes } from '@/lib/sis/devoir-en-base';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';
import { cohortesDuCompte, elevesParCohorte, lireLeTableauDesCohortes } from '@/lib/sis/cohortes-portee';
import { NATURE_DU_TIPE, NATURES_DE_COLLOSCOPE } from '@/lib/sis/natures';
import { encadrantsDeLaClasse, feuillesDeLaSeance, feuillesTenues, feuillesValidees, toutesValidees } from '@/lib/sis/tipe-appel';

/**
 * **La séance TIPE a une feuille par encadrant** (0.90, lot 5), et une
 * *Sans encadrant*. Sans `?feuille=`, la route dit les feuilles que la
 * personne tient ; avec, elle rend celle-là. Un encadrant tient la sienne et
 * *Sans encadrant* ; qui tient le temps du centre, toutes.
 */
async function lesFeuillesTenues(adresse: string, seance: { classeId: string; annee: string }, tientTout: boolean) {
  const base = baseSis();
  const [[moi], feuilles, encadrants] = await Promise.all([
    base.select({ id: personnes.id }).from(personnes).where(eq(personnes.email, adresse)).limit(1),
    feuillesDeLaSeance(base, seance.annee, seance.classeId),
    encadrantsDeLaClasse(base, seance.annee, seance.classeId)
  ]);
  return { moi: moi?.id ?? null, feuilles, tenues: feuillesTenues(feuilles, moi?.id ?? null, encadrants, tientTout) };
}

/**
 * **Le remplaçant tient la feuille de sa séance** (0.03.6) — l'intervenant
 * d'une préparation, qui n'enseigne pas forcément dans la classe : cette
 * séance seule, sans la portée de la classe.
 */
async function sonRemplacant(adresse: string, seance: { remplacantId: string | null }): Promise<boolean> {
  if (!seance.remplacantId) return false;
  const [moi] = await baseSis().select({ id: personnes.id }).from(personnes).where(eq(personnes.email, adresse)).limit(1);
  return moi?.id === seance.remplacantId;
}

/**
 * **Le groupe d'un inscrit dans la série de la séance** (0.14) — sa cohorte
 * de TP, de colle ou de simulation, par son nom —, en expression SQL sur
 * `inscriptions`. `null` quand la séance prend toute la classe.
 */
const sonGroupe = (serieId: string | null) =>
  serieId
    ? sql<string | null>`(select k.nom from cohortes_membres m join cohortes k on k.id = m.cohorte_id where m.serie_id = ${serieId} and m.personne_id = "inscriptions"."personne_id" limit 1)`
    : sql<string | null>`null`;

/**
 * **Le groupe d'un inscrit sur la feuille de cette séance.** Une colle ou une
 * simulation porte ses élèves (0.22.23) : en est qui est sur la séance, non
 * qui est aujourd'hui dans son groupe. Les autres séances lisent la série.
 */
const surLaSeance = (s: { id: string; type: string; serieId: string | null; groupe: string | null }) =>
  (NATURES_DE_COLLOSCOPE as readonly string[]).includes(s.type)
    ? sql<string | null>`(case when exists (select 1 from seances_eleves x where x.seance_id = ${s.id} and x.personne_id = "inscriptions"."personne_id") then ${s.groupe ?? ''} else null end)`
    : sonGroupe(s.serieId);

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
      // Le groupe de la séance, et la série où le chercher (0.14).
      groupe: cohortes.nom,
      serieId: cohortes.serieId,
      // Une activité du LMS (0.20.10) : ses non-membres ne sont pas « sans groupe », ils ne sont pas concernés.
      origineDuGroupe: cohortes.origine,
      cohorteId: seances.cohorteId,
      periodeId: seances.periodeId,
      creneauColleId: seances.creneauColleId,
      colleurId: seances.colleurId,
      remplacantId: seances.remplacantId,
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
    .leftJoin(cohortes, eq(cohortes.id, seances.cohorteId))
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

    if (seance.type === NATURE_DU_TIPE) {
      const { feuilles, tenues } = await lesFeuillesTenues(verdict.garde.adresse, seance, portee.toutes);
      if (!tenues.length) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
      const validees = await feuillesValidees(baseSis(), [seanceId]);
      const voulue = request.nextUrl.searchParams.get('feuille');
      const entete = { id: seance.id, classe: seance.classe, matiere: 'TIPE', debut: seance.debut, fin: seance.fin };
      if (!voulue) {
        return NextResponse.json({
          seance: { ...entete, groupe: null, appelFait: toutesValidees(feuilles, validees, seanceId) },
          eleves: [],
          tipe: {
            feuilles: tenues.map((f) => ({ id: f.id, prenom: f.prenom, nom: f.nom, eleves: f.eleves.length, appelFait: validees.has(`${seanceId}|${f.id}`) }))
          },
          peutEcrire: verdict.garde.peut('absences', 'appeler')
        });
      }
      const feuille = tenues.find((f) => f.id === voulue);
      if (!feuille) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
      const lus = feuille.eleves.length
        ? await baseSis().select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom }).from(personnes).where(inArray(personnes.id, feuille.eleves))
        : [];
      const absentsTipe = new Set(
        (
          await baseSis()
            .select({ personneId: presences.personneId })
            .from(presences)
            .where(and(eq(presences.seanceId, seanceId), eq(presences.presence, 'absent')))
        ).map((p) => p.personneId)
      );
      return NextResponse.json({
        seance: { ...entete, groupe: feuille.nom ? `${feuille.nom} ${feuille.prenom ?? ''}`.trim() : null, appelFait: validees.has(`${seanceId}|${feuille.id}`) },
        feuille: feuille.id,
        eleves: lus
          .sort((x, y) => x.nom.localeCompare(y.nom, 'fr') || x.prenom.localeCompare(y.prenom, 'fr'))
          .map((e) => ({ id: e.id, nom: e.nom, prenom: e.prenom, absent: absentsTipe.has(e.id) })),
        sansGroupe: 0,
        peutEcrire: verdict.garde.peut('absences', 'appeler')
      });
    }

    if (!dansLaPortee(portee, seance.classeId) && !(await parSaCohorte(verdict.garde.adresse, seance, 'consulter')) && !(await sonRemplacant(verdict.garde.adresse, seance))) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }

    const base = baseSis();

    // La feuille, c'est la classe — et le groupe quand la séance n'en prend
    // qu'un : un TP de G1 ne demande pas de répondre de G2.
    const eleves = await base
      .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom, groupe: surLaSeance(seance) })
      .from(inscriptions)
      .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
      .where(and(eq(inscriptions.classeId, seance.classeId), eq(inscriptions.annee, seance.annee)))
      .orderBy(asc(personnes.nom), asc(personnes.prenom));

    const lue = surLaFeuille(eleves, seance.groupe);
    const concernes = lue.concernes;
    const sansGroupe = seance.origineDuGroupe === 'professeur' || (NATURES_DE_COLLOSCOPE as readonly string[]).includes(seance.type) ? 0 : lue.sansGroupe;

    const absents = new Set(
      (
        await base
          .select({ personneId: presences.personneId })
          .from(presences)
          .where(and(eq(presences.seanceId, seanceId), eq(presences.presence, 'absent')))
      ).map((p) => p.personneId)
    );

    /**
     * **Une épreuve d'activité, une seule liste** (15 nov. 2026) : elle pose
     * une séance par classe de ses membres, mais le groupe tient une salle.
     * La feuille nomme l'activité et ses séances sœurs ; la fenêtre les lit
     * toutes et les montre d'un tenant. L'absence reste sur la séance de la
     * classe de l'élève.
     */
    // Un rattrapage de plusieurs classes (0.22.16, lot 4) se lit de même : ses séances sœurs ont son créneau.
    const rattrapage = seance.creneauColleId && seance.periodeId ? { id: seance.creneauColleId, nom: seance.groupe ?? '' } : null;
    const activite = seance.origineDuGroupe === 'professeur' && seance.cohorteId ? { id: seance.cohorteId, nom: seance.groupe ?? '' } : rattrapage;
    const soeurs = rattrapage
      ? (await base.select({ id: seances.id }).from(seances).where(and(eq(seances.creneauColleId, rattrapage.id), eq(seances.debut, seance.debut)))).map((x) => x.id)
      : activite && seance.periodeId
        ? (
            await base
              .select({ id: seances.id })
              .from(seances)
              .where(and(eq(seances.periodeId, seance.periodeId), eq(seances.cohorteId, activite.id), eq(seances.debut, seance.debut)))
          ).map((x) => x.id)
        : [];

    return NextResponse.json({
      seance: {
        id: seance.id,
        classe: seance.classe,
        matiere: seance.matiere,
        groupe: seance.groupe,
        activite,
        soeurs,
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
  const corps = (await request.json().catch(() => ({}))) as { absents?: unknown; ensemble?: unknown; ecraserLesNotes?: unknown };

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

    if (seance.type === NATURE_DU_TIPE) {
      const { moi: moiId, feuilles, tenues } = await lesFeuillesTenues(garde.adresse, seance, portee.toutes);
      const feuille = tenues.find((f) => f.id === request.nextUrl.searchParams.get('feuille'));
      if (!feuille) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
      const surLaFeuilleTipe = new Set(feuille.eleves);
      const voulusTipe = (Array.isArray(corps.absents) ? corps.absents : []).filter((v): v is string => typeof v === 'string' && surLaFeuilleTipe.has(v));
      const absentsTipe = [...new Set(voulusTipe)];
      const base = baseSis();
      await base.transaction(async (tx) => {
        // Seuls les élèves de cette feuille : les autres feuilles de la séance ne bougent pas.
        if (feuille.eleves.length) await tx.delete(presences).where(and(eq(presences.seanceId, seanceId), inArray(presences.personneId, feuille.eleves)));
        if (absentsTipe.length) {
          await tx
            .insert(presences)
            .values(absentsTipe.map((personneId) => ({ id: crypto.randomUUID(), seanceId, personneId, presence: 'absent', constateePar: moiId })));
        }
        const maintenant = new Date();
        await tx
          .insert(tipeFeuilles)
          .values({ seanceId, feuille: feuille.id, appelLe: maintenant, appelPar: moiId })
          .onConflictDoUpdate({ target: [tipeFeuilles.seanceId, tipeFeuilles.feuille], set: { appelLe: maintenant, appelPar: moiId } });
        // L'appel de la séance est fait quand toutes ses feuilles le sont.
        const validees = new Set(
          (await tx.select({ f: tipeFeuilles.feuille, le: tipeFeuilles.appelLe }).from(tipeFeuilles).where(eq(tipeFeuilles.seanceId, seanceId)))
            .filter((v) => v.le)
            .map((v) => `${seanceId}|${v.f}`)
        );
        if (toutesValidees(feuilles, validees, seanceId)) await tx.update(seances).set({ appelLe: maintenant, appelPar: moiId }).where(eq(seances.id, seanceId));
      });
      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'seance',
        objetId: seanceId,
        detail: `appel TIPE validé (feuille ${feuille.id}), ${absentsTipe.length} absent(s)`
      });
      return NextResponse.json({ absents: absentsTipe.length, copiesNotees: 0 });
    }

    if (!dansLaPortee(portee, seance.classeId) && !(await parSaCohorte(garde.adresse, seance, 'appeler')) && !(await sonRemplacant(garde.adresse, seance))) {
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
     * **Une colle de plusieurs classes s'appelle d'un geste** (0.22.16, lot 4 ;
     * 0.20.10) : `ensemble` — l'écran d'évaluation d'un rattrapage, qui tient
     * tous ses élèves — écrit aussi l'appel de ses séances sœurs (même
     * créneau, ou même épreuve d'activité, à la même heure). Chacune ne prend
     * que ses élèves. Sans lui, la séance seule : la fenêtre d'appel écrit
     * feuille par feuille.
     */
    const cibles = [seance];
    if (corps.ensemble === true) {
      const autres = await base
        .select({ id: seances.id })
        .from(seances)
        .where(
          and(
            eq(seances.debut, seance.debut),
            sql`${seances.id} <> ${seanceId}`,
            seance.creneauColleId
              ? eq(seances.creneauColleId, seance.creneauColleId)
              : seance.periodeId && seance.cohorteId
                ? and(eq(seances.periodeId, seance.periodeId), eq(seances.cohorteId, seance.cohorteId))
                : sql`false`
          )
        );
      for (const { id } of autres) {
        const soeur = await laSeance(id);
        if (soeur && (dansLaPortee(portee, soeur.classeId) || (await parSaCohorte(garde.adresse, soeur, 'appeler')) || (await sonRemplacant(garde.adresse, soeur)))) cibles.push(soeur);
      }
    }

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
    const parCible = await Promise.all(
      cibles.map(async (c) => {
        const inscrits = new Set(
          surLaFeuille(
            await base
              .select({ id: inscriptions.personneId, groupe: surLaSeance(c) })
              .from(inscriptions)
              .where(and(eq(inscriptions.classeId, c.classeId), eq(inscriptions.annee, c.annee))),
            c.groupe
          ).concernes.map((i) => i.id)
        );
        return { id: c.id, absents: [...new Set(voulus.filter((id) => inscrits.has(id)))] };
      })
    );
    const absents = parCible.flatMap((c) => c.absents);

    /** Les copies notées que l'appel contredit — rapportées, jamais écrasées. */
    let contredits: string[] = [];

    await base.transaction(async (tx) => {
      for (const c of parCible) {
        // La feuille se réécrit en entier : corriger un appel, c'est le refaire,
        // et ce qui n'y est plus redevient présent.
        await tx.delete(presences).where(eq(presences.seanceId, c.id));

        if (c.absents.length > 0) {
          await tx.insert(presences).values(
            c.absents.map((personneId) => ({
              id: crypto.randomUUID(),
              seanceId: c.id,
              personneId,
              presence: 'absent',
              constateePar: moi?.id ?? null
            }))
          );
        }

        await tx
          .update(seances)
          .set({ appelLe: new Date(), appelPar: moi?.id ?? null })
          .where(eq(seances.id, c.id));

        /**
         * **Si c'est un devoir, l'appel descend dans les notes** (règle 33).
         * La case à cocher de la feuille a disparu : l'appel est désormais la
         * seule plume sur l'absence, et une absence qui ne descendrait pas
         * laisserait la grille croire que la copie attend encore.
         */
        contredits = [...contredits, ...(await reporterLAppelSurLesNotes(tx, { seanceId: c.id, absents: c.absents, ecraser: corps.ecraserLesNotes === true }))];
      }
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
      copiesNotees: contredits.length,
      /** Qui, et quelle note : l'écran les nomme et demande s'il faut les déclarer absents (28 nov.). */
      contredites: contredits.length
        ? await base
            .select({ personneId: personnes.id, nom: personnes.nom, prenom: personnes.prenom, valeur: notes.valeur, rendu: devoirs.renduLe })
            .from(notes)
            .innerJoin(personnes, eq(personnes.id, notes.personneId))
            .innerJoin(devoirs, eq(devoirs.id, notes.devoirId))
            .innerJoin(seances, eq(seances.periodeId, devoirs.periodeId))
            .where(and(eq(seances.id, seanceId), inArray(notes.personneId, contredits)))
            .then((l) => l.map((x) => ({ personneId: x.personneId, eleve: `${x.prenom} ${x.nom}`, valeur: x.valeur === null ? null : Number(x.valeur), rendu: x.rendu !== null })))
        : []
    });
  } catch (error) {
    logger.error('SIS : la validation de l’appel a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
