/**
 * GET /api/sis/edt — l'emploi du temps d'une semaine.
 *
 * **Le professeur ne se lit pas, il se déduit.** La séance porte sa classe et
 * sa matière ; l'affectation dit qui les tient, la base garantissant qu'il n'y
 * en a qu'un (index `affectations_un_professeur`). Une séance peut nommer un
 * **remplaçant**, et c'est la seule fois où quelqu'un est écrit ici — avec
 * le **colleur** d'une colle (0.22) : l'affectation de la classe désignerait
 * son professeur, pas celui qui interroge.
 *
 * **Les heures sortent telles qu'elles sont en base** — murales, sans fuseau.
 * Les convertir en instant pour les rendre, c'est le décalage assuré au
 * changement d'heure : ce qui se dit « huit heures » dans un couloir se dit
 * « huit heures » toute l'année.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, gte, inArray, isNull, lt, notInArray, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { baseSis } from '@/db/client';
import { affectations, classes, cohortes, cohortesMembres, cohortesSeries, groupesDeSerie, matieres, periodes, personnes, seances } from '@/db/schema';
import { NATURE_DU_GROUPE_DE_RATTRAPAGE, NATURES_DE_COLLOSCOPE } from '@/lib/sis/natures';
import { NATURE_DE_L_ACTIVITE } from '@/lib/sis/activite-agenda';
import { exigerEcran } from '@/lib/sis/garde';
import { dansLaPortee, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { nomAffiche } from '@/lib/sis/noms';
import { logger } from '@/lib/logger';
import { cohortesAnimees } from '@/lib/sis/cohortes-portee';
import { anneeScolaire } from '@/lib/sis/horloge';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'edt', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const p = request.nextUrl.searchParams;
  const classeId = (p.get('classe') ?? '').trim();
  const dePuis = (p.get('du') ?? '').trim();
  const jusqua = (p.get('au') ?? '').trim();
  // `?prof=moi` : l'emploi du temps de qui demande, sans jamais accepter
  // l'identifiant d'un autre — la portée se pose ici, pas dans l'écran.
  const sien = p.get('prof') === 'moi';

  if (!dePuis || !jusqua) {
    return NextResponse.json({ error: 'periode_manquante', champs: ['du', 'au'] }, { status: 400 });
  }

  try {
    const base = baseSis();
    const peutEcrire = verdict.garde.ecrit('edt');
    const portee = await porteeDeLaPersonne(base, verdict.garde.adresse, tientLeTemps(verdict.garde));

    // **La classe demandée doit être dans la portée.** Sans ce garde,
    // n'importe quel élève lirait l'emploi du temps d'à côté avec une requête
    // à la main : l'écran ne propose que ses classes, mais un écran ne garde
    // rien.
    //
    // **404 et non 403**, comme partout dans le module : un refus confirme
    // que la classe existe, un « introuvable » ne dit rien.
    if (classeId && !dansLaPortee(portee, classeId)) {
      return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    }

    let moi: string | null = null;
    // Animer une cohorte (un colleur sans classe) vaut enseigner ici (0.14).
    const anime =
      !portee.toutes && !portee.enseigne && !!portee.personneId &&
      (await cohortesAnimees(base, portee.personneId, anneeScolaire(dePuis))).length > 0;

    if (sien) {
      // **Sans fiche, « mes séances » n'a pas de sens** — c'est le cas de
      // l'administration applicative, qui n'enseigne pas. L'écran doit le
      // savoir pour ouvrir sur une classe au lieu d'une grille vide qui
      // ressemble à une panne.
      if (!portee.personneId) {
        return NextResponse.json({ seances: [], aUneFiche: false, classes: portee.classes, peutEcrire });
      }
      // **« Ce qui me concerne » ne veut pas la même chose pour tous.** Un
      // professeur, ce sont les heures qu'il tient ; un élève, ce sont
      // **toutes** celles de sa classe — il n'en tient aucune, et lui rendre
      // ses propres séances lui rendrait une grille vide.
      moi = portee.enseigne || anime ? portee.personneId : null;
    }

    const prof = { id: personnes.id, nom: personnes.nom, prenom: personnes.prenom };
    const colleur = alias(personnes, 'colleur');
    const groupeDeLaSeance = alias(cohortes, 'groupe_de_la_seance');

    // **Un élève voit les colles de son groupe**, pas celles des neuf autres :
    // la classe entière passe en colle chaque semaine, lui une ou deux fois.
    // Ce qu'un élève ne voit que de ses groupes : les colles, les simulations, les séances d'activité (0.20.10).
    const PAR_GROUPE = [...NATURES_DE_COLLOSCOPE, NATURE_DE_L_ACTIVITE];
    const eleve = !portee.toutes && !portee.enseigne && !anime && !!portee.personneId;
    // Et le groupe de chacun de ses rattrapages (0.22.16), qui n'est pas un groupe G.
    const sesGroupes = eleve
      ? (
          await Promise.all([
            base
              .select({ cohorteId: groupesDeSerie.cohorteId })
              .from(groupesDeSerie)
              .where(and(eq(groupesDeSerie.personneId, portee.personneId as string), inArray(groupesDeSerie.nature, [...NATURES_DE_COLLOSCOPE]))),
            base
              .select({ cohorteId: cohortesMembres.cohorteId })
              .from(cohortesMembres)
              .innerJoin(cohortesSeries, eq(cohortesSeries.id, cohortesMembres.serieId))
              .where(and(eq(cohortesMembres.personneId, portee.personneId as string), eq(cohortesSeries.nature, NATURE_DU_GROUPE_DE_RATTRAPAGE))),
            // Et ses activités (0.20.10) : une séance d'activité ne paraît qu'à ses membres.
            base
              .select({ cohorteId: cohortesMembres.cohorteId })
              .from(cohortesMembres)
              .innerJoin(cohortes, eq(cohortes.id, cohortesMembres.cohorteId))
              .where(and(eq(cohortesMembres.personneId, portee.personneId as string), eq(cohortes.origine, 'professeur')))
          ])
        )
          .flat()
          .map((i) => i.cohorteId as string)
      : [];

    const lignes = await base
      .select({
        id: seances.id,
        type: seances.type,
        debut: seances.debut,
        fin: seances.fin,
        salle: seances.salle,
        // Le groupe de la séance — TP, colle, simulation : sa cohorte (0.14).
        groupe: groupeDeLaSeance.nom,
        appelLe: seances.appelLe,
        regleId: seances.regleId,
        classe: classes.nom,
        classeId: seances.classeId,
        matiere: matieres.nom,
        matiereCourt: matieres.nomCourt,
        // **Ce qui descend d'une période n'a pas de matière** — un DS, des
        // vacances, un conseil. Sans son libellé, la grille n'aurait rien à
        // écrire dans la case, et une case vide ressemble à un défaut.
        libellePeriode: periodes.libelle,
        // Une épreuve d'activité publiée (0.20.10) : *Absences* n'appelle qu'elle.
        publieeLe: periodes.publieeLe,
        titulaireNom: prof.nom,
        titulairePrenom: prof.prenom,
        titulaireId: prof.id,
        remplacantId: seances.remplacantId,
        colleurNom: colleur.nom,
        colleurPrenom: colleur.prenom
      })
      .from(seances)
      .leftJoin(classes, eq(classes.id, seances.classeId))
      .leftJoin(matieres, eq(matieres.id, seances.matiereId))
      .leftJoin(periodes, eq(periodes.id, seances.periodeId))
      // La déduction, en une jointure : classe + matière + année → l'affecté.
      // Pas pour une colle : elle nomme son colleur.
      .leftJoin(
        affectations,
        and(
          eq(affectations.classeId, seances.classeId),
          eq(affectations.matiereId, seances.matiereId),
          eq(affectations.annee, seances.annee),
          notInArray(seances.type, [...NATURES_DE_COLLOSCOPE])
        )
      )
      .leftJoin(personnes, eq(personnes.id, affectations.personneId))
      .leftJoin(colleur, eq(colleur.id, seances.colleurId))
      .leftJoin(groupeDeLaSeance, eq(groupeDeLaSeance.id, seances.cohorteId))
      .where(
        and(
          gte(seances.debut, `${dePuis} 00:00:00`),
          lt(seances.debut, `${jusqua} 23:59:59`),
          classeId ? eq(seances.classeId, classeId) : undefined,
          // « Ses » séances : celles qu'il tient — sauf qu'un autre les remplace (0.03.6) —,
          // celles qu'il remplace, ses colles.
          moi ? or(and(eq(affectations.personneId, moi), isNull(seances.remplacantId)), eq(seances.remplacantId, moi), eq(seances.colleurId, moi)) : undefined,
          eleve
            ? sesGroupes.length
              ? or(notInArray(seances.type, PAR_GROUPE), inArray(seances.cohorteId, sesGroupes))
              : notInArray(seances.type, PAR_GROUPE)
            : undefined,
          // Sans classe demandée et sans enseignement, c'est la portée qui
          // borne : les classes de l'élève, et rien d'autre.
          !classeId && !moi && !portee.toutes
            ? inArray(
                seances.classeId,
                portee.classes.map((c) => c.id)
              )
            : undefined
        )
      )
      .orderBy(asc(seances.debut), asc(classes.nom));

    return NextResponse.json({
      seances: lignes.map((l) => ({
        id: l.id,
        type: l.type,
        debut: l.debut,
        fin: l.fin,
        salle: l.salle,
        groupe: l.groupe,
        classe: l.classe,
        classeId: l.classeId,
        matiere: l.matiere,
        matiereCourt: l.matiereCourt,
        libellePeriode: l.libellePeriode,
        ...(l.type === 'activite' ? { publiee: l.publieeLe !== null } : {}),
        professeur: l.colleurNom
          ? nomAffiche(l.colleurPrenom ?? '', l.colleurNom)
          : l.titulaireNom
            ? nomAffiche(l.titulairePrenom ?? '', l.titulaireNom)
            : null,
        remplace: !!l.remplacantId,
        appelFait: !!l.appelLe,
        regleId: l.regleId
      })),
      aUneFiche: true,
      // **Les classes voyagent avec la grille.** L'écran les demandait à
      // `/api/sis/inscriptions`, que ni un professeur ni un élève n'a le
      // droit de lire : leur menu de classes restait vide, et l'emploi du
      // temps avec lui.
      classes: portee.classes,
      /** Vrai pour un élève : sa classe est la seule, le menu n'a rien à demander. */
      porteeUnique: !portee.toutes && portee.classes.length <= 1,
      peutEcrire
    });
  } catch (error) {
    logger.error('SIS : l’emploi du temps a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
