/**
 * GET /api/sis/absences — ce que chacun a le droit de regarder.
 *
 * **Trois lectures, un seul écran.** La scolarité voit la pile à justifier et
 * le récapitulatif de toutes les classes ; le professeur voit les absences du
 * jour dans ses classes et le rappel de sa matière ; l'élève voit les siennes,
 * depuis le début de l'année. Ce ne sont pas trois écrans déguisés en un —
 * c'est le même objet regardé de trois places.
 *
 * **La portée décide, jamais le paramètre.** L'écran ne propose que ce qu'il
 * peut ; la route le vérifie quand même, parce qu'un écran ne garde rien.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, desc, eq, gte, inArray, lte, or } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { affectations, classes, inscriptions, matieres, periodes, personnes, presences, seances } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { etendueSurLaClasse, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { lireLaConfiguration, ConfigurationIncomplete } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import {
  bornesDuRecapitulatif,
  compter,
  estUneEtendue,
  etatDeLAbsence,
  EtendueIntrouvable,
  resteAJustifier,
  type Etendue
} from '@/lib/sis/absences';
import { nomAffiche } from '@/lib/sis/noms';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'absences', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const p = request.nextUrl.searchParams;
  const demande = (p.get('etendue') ?? 'trimestre').trim();

  if (!estUneEtendue(demande)) {
    return NextResponse.json({ error: 'etendue_inconnue', champs: ['etendue'] }, { status: 400 });
  }

  const etendue: Etendue = demande;

  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const maintenant = new Date();
    const aujourdhui = jourDuCentre(maintenant, configuration.fuseau);
    const annee = anneeScolaire(aujourdhui);

    const portee = await porteeDeLaPersonne(base, verdict.garde.adresse, tientLeTemps(verdict.garde));
    const justifie = verdict.garde.peut('absences', 'justifier');
    const appelle = verdict.garde.peut('absences', 'appeler');

    /**
     * **Jusqu'où chaque classe s'ouvre, classe par classe.**
     *
     * C'était une déduction du rôle — « ni justifier ni appeler, donc c'est un
     * élève, donc les siennes ». Elle tenait, mais elle ne se lisait nulle
     * part, et elle se serait trompée sur un professeur dont l'enfant étudie
     * dans une classe voisine. La réponse vient maintenant du tableau des
     * liens (règle 21) : le lien dit ce qu'il ouvre.
     */
    const tableau = await liensDeLEcran(base, 'absences');
    const entieres: string[] = [];
    const deSoi: string[] = [];

    for (const c of portee.classes) {
      const etendue = etendueSurLaClasse(tableau, portee, c.id, 'absences', 'consulter');
      if (etendue === 'classe') entieres.push(c.id);
      else if (etendue === 'soi') deSoi.push(c.id);
    }

    // L'élève voit son année entière ; qui voit une classe s'en tient à la
    // période choisie. La distinction porte sur la personne, pas sur la
    // classe : nul n'a les deux à la fois.
    const siennes = entieres.length === 0 && deSoi.length > 0 ? portee.personneId : null;

    if (!portee.toutes && entieres.length === 0 && deSoi.length === 0) {
      return NextResponse.json({ absences: [], recapitulatif: [], sansPortee: true });
    }

    const trimestres = await base
      .select({ du: periodes.debutLe, au: periodes.finLe })
      .from(periodes)
      .where(and(eq(periodes.type, 'trimestre'), eq(periodes.annee, annee)))
      .orderBy(asc(periodes.debutLe));

    const bornesAnnee = { du: `${annee.slice(0, 4)}-09-01`, au: `${annee.slice(5)}-08-31` };

    let bornes: { du: string; au: string };

    try {
      bornes = bornesDuRecapitulatif(etendue, aujourdhui, bornesAnnee, trimestres);
    } catch (erreur) {
      if (erreur instanceof EtendueIntrouvable) {
        // Hors trimestre — les vacances d'été, par exemple. On le dit plutôt
        // que de rendre un récapitulatif vide qui ressemble à « aucune absence ».
        return NextResponse.json({ error: erreur.code }, { status: 409 });
      }
      throw erreur;
    }

    /** Le socle commun : toute absence que ce compte a le droit de regarder. */
    const lignes = await base
      .select({
        id: presences.id,
        seanceId: presences.seanceId,
        etat: presences.etat,
        motif: presences.motif,
        dateJustificatif: presences.dateJustificatif,
        eleveId: personnes.id,
        nom: personnes.nom,
        prenom: personnes.prenom,
        debut: seances.debut,
        fin: seances.fin,
        classeId: seances.classeId,
        classe: classes.nom,
        matiereId: seances.matiereId,
        matiere: matieres.nomCourt,
        matiereLongue: matieres.nom
      })
      .from(presences)
      .innerJoin(seances, eq(seances.id, presences.seanceId))
      .innerJoin(personnes, eq(personnes.id, presences.personneId))
      .leftJoin(classes, eq(classes.id, seances.classeId))
      .leftJoin(matieres, eq(matieres.id, seances.matiereId))
      .where(
        and(
          eq(presences.presence, 'absent'),
          eq(seances.annee, annee),
          // L'élève voit son année entière ; les autres, la période choisie.
          siennes ? eq(presences.personneId, siennes) : undefined,
          siennes ? undefined : gte(seances.debut, `${bornes.du} 00:00:00`),
          siennes ? undefined : lte(seances.debut, `${bornes.au} 23:59:59`),
          // Chaque classe s'ouvre à sa propre largeur : entière, ou la seule
          // personne. Un `inArray` unique sur toutes les classes de la portée
          // rendrait à l'élève les absences de ses camarades.
          portee.toutes
            ? undefined
            : or(
                entieres.length ? inArray(seances.classeId, entieres) : undefined,
                deSoi.length && portee.personneId
                  ? and(
                      inArray(seances.classeId, deSoi),
                      eq(presences.personneId, portee.personneId)
                    )
                  : undefined
              )
        )
      )
      .orderBy(desc(seances.debut), asc(personnes.nom));

    const avecEtat = lignes.map((l) => ({
      ...l,
      etatCalcule: etatDeLAbsence(
        { etat: l.etat, finDeSeance: l.fin },
        configuration.fuseau,
        configuration.delaiJustificationHeures,
        maintenant
      ),
      resteMinutes: resteAJustifier(
        { etat: l.etat, finDeSeance: l.fin },
        configuration.fuseau,
        configuration.delaiJustificationHeures,
        maintenant
      )
    }));

    const enLigne = (l: (typeof avecEtat)[number]) => ({
      id: l.id,
      seanceId: l.seanceId,
      eleve: nomAffiche(l.prenom, l.nom),
      eleveId: l.eleveId,
      classe: l.classe,
      classeId: l.classeId,
      matiere: l.matiere ?? l.matiereLongue,
      debut: l.debut,
      fin: l.fin,
      etat: l.etatCalcule,
      motif: l.motif,
      dateJustificatif: l.dateJustificatif,
      resteMinutes: l.resteMinutes
    });

    /**
     * **La pile ne porte que ce qui est encore justifiable.** Passé le délai,
     * l'absence quitte l'écran des justifications : elle est comptée, elle
     * n'est plus décidable. La laisser avec un interrupteur mort inviterait à
     * le presser.
     */
    /**
     * **Enseigne-t-il ?** C'est ce qui décide si l'écran lui propose de faire
     * l'appel, et non le droit (règle 33). La scolarité **détient** ce
     * droit — il lui faut, pour surveiller les DS — mais ce geste-là se fait
     * depuis l'en-tête du devoir, dans *Saisie des notes*.
     *
     * Le droit ne sait pas distinguer les deux circonstances ; l'affectation,
     * si : qui n'a aucune classe n'a aucune séance à appeler ici.
     */
    const enseigne =
      !!portee.personneId &&
      (
        await base
          .select({ id: affectations.id })
          .from(affectations)
          .where(and(eq(affectations.personneId, portee.personneId), eq(affectations.annee, annee)))
          .limit(1)
      ).length > 0;

    const pile = justifie ? avecEtat.filter((l) => l.etatCalcule === 'a_justifier').map(enLigne) : [];

    /**
     * **Le jour : qui manque, toutes matières.** Le professeur le regarde en
     * premier — un élève parti depuis ce matin se repère ainsi —, et la
     * scolarité aussi, puisque c'est elle qui justifiera.
     *
     * **La condition n'est plus le droit d'appel.** Depuis la règle 33, la
     * scolarité détient ce droit pour surveiller les DS : s'en servir ici lui
     * ouvrirait cette section pour une raison qui n'a rien à voir. On dit
     * donc ce qu'on veut dire — qui enseigne, ou qui justifie.
     */
    const duJour =
      enseigne || justifie
        ? avecEtat.filter((l) => l.debut.slice(0, 10) === aujourdhui).map(enLigne)
        : [];

    /**
     * Le récapitulatif : une ligne par élève **ayant au moins une absence**.
     * Une liste où tout le monde est à zéro ne se lit plus.
     */
    const parEleve = new Map<string, typeof avecEtat>();
    for (const l of avecEtat) {
      const cle = `${l.classeId}|${l.eleveId}`;
      (parEleve.get(cle) ?? parEleve.set(cle, []).get(cle)!).push(l);
    }

    const recapitulatif = [...parEleve.values()]
      .map((groupe) => {
        const tete = groupe[0];

        return {
          eleveId: tete.eleveId,
          eleve: nomAffiche(tete.prenom, tete.nom),
          classe: tete.classe,
          classeId: tete.classeId,
          ...compter(
            groupe.map((l) => ({ etat: l.etat, finDeSeance: l.fin })),
            configuration.fuseau,
            configuration.delaiJustificationHeures,
            maintenant
          )
        };
      })
      .sort((a, b) => (a.classe ?? '').localeCompare(b.classe ?? '') || a.eleve.localeCompare(b.eleve));

    /**
     * **Le rappel du professeur ne porte que sa matière.** Il voit toutes les
     * absences de ses classes pour la journée — un élève parti depuis ce matin
     * se repère ainsi —, mais son cumul est celui des heures qu'il donne.
     */
    let parMatiere: typeof recapitulatif = [];

    if (appelle && !portee.toutes && portee.personneId) {
      const siennesMatieres = await base
        .selectDistinct({ classeId: affectations.classeId, matiereId: affectations.matiereId })
        .from(affectations)
        .where(and(eq(affectations.personneId, portee.personneId), eq(affectations.annee, annee)));

      const charges = new Set(siennesMatieres.map((a) => `${a.classeId}|${a.matiereId}`));

      const parEleveMatiere = new Map<string, typeof avecEtat>();
      for (const l of avecEtat) {
        if (!l.matiereId || !charges.has(`${l.classeId}|${l.matiereId}`)) continue;
        const cle = `${l.classeId}|${l.matiereId}|${l.eleveId}`;
        (parEleveMatiere.get(cle) ?? parEleveMatiere.set(cle, []).get(cle)!).push(l);
      }

      parMatiere = [...parEleveMatiere.values()]
        .map((groupe) => {
          const tete = groupe[0];

          return {
            eleveId: tete.eleveId,
            eleve: nomAffiche(tete.prenom, tete.nom),
            classe: tete.classe,
            classeId: tete.classeId,
            matiere: tete.matiere ?? tete.matiereLongue,
            ...compter(
              groupe.map((l) => ({ etat: l.etat, finDeSeance: l.fin })),
              configuration.fuseau,
              configuration.delaiJustificationHeures,
              maintenant
            )
          };
        })
        .sort((a, b) => (a.classe ?? '').localeCompare(b.classe ?? '') || a.eleve.localeCompare(b.eleve));
    }

    /**
     * **Les élèves que ce compte regarde** — pour le filtre par nom (lot 4.2).
     *
     * La liste ne se déduit **pas** des absences chargées : un élève sans
     * absence doit pouvoir se chercher, et la réponse « aucune absence » est
     * justement celle qu'on venait vérifier. Elle vient donc des inscriptions,
     * bornée par la même portée que le reste de l'écran.
     *
     * Vide pour l'élève : chercher parmi les siens n'a pas d'objet.
     */
    const ouvertes = portee.toutes ? null : entieres;

    const eleves =
      siennes || (ouvertes && ouvertes.length === 0)
        ? []
        : (
            await base
              .select({
                id: personnes.id,
                nom: personnes.nom,
                prenom: personnes.prenom,
                classe: classes.nom
              })
              .from(inscriptions)
              .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
              .innerJoin(classes, eq(classes.id, inscriptions.classeId))
              .where(
                ouvertes
                  ? and(eq(inscriptions.annee, annee), inArray(inscriptions.classeId, ouvertes))
                  : eq(inscriptions.annee, annee)
              )
              .orderBy(asc(classes.nom), asc(personnes.nom), asc(personnes.prenom))
          ).map((e) => ({ id: e.id, eleve: nomAffiche(e.prenom, e.nom), classe: e.classe }));

    return NextResponse.json({
      etendue,
      bornes,
      /**
       * Le jour du centre, calculé ici parce qu'ici seulement on connaît son
       * fuseau. Le navigateur ne doit pas le redériver : sa propre horloge et
       * celle du couloir ne changent pas de jour au même instant.
       */
      aujourdhui,
      delaiHeures: configuration.delaiJustificationHeures,
      peutJustifier: justifie,
      peutAppeler: appelle,
      /** Il tient des classes : l'appel de ses séances le regarde. */
      enseigne,
      /** Vrai pour l'élève : il ne voit que les siennes, et toute son année. */
      sesPropresAbsences: !!siennes,
      pile,
      duJour,
      recapitulatif,
      parMatiere,
      mesAbsences: siennes ? avecEtat.map(enLigne) : [],
      /** Qui justifie : les absences de la période, une à une, pour le détail d'un élève (0.03.4). */
      detail: justifie && !siennes ? avecEtat.map(enLigne) : [],
      /** Ceux qu'on peut chercher par leur nom. */
      eleves
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : les absences n’ont pas pu se lire', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
