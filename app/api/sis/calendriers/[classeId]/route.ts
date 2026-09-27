/**
 * POST /api/sis/calendriers/[classeId] — l'emploi du temps part vers le
 * calendrier de la classe.
 *
 * **Un geste explicite, au nom de qui le fait.** Rien ne monte tout seul :
 * poser une règle n'envoie rien, corriger une séance n'envoie rien, et c'est
 * délibéré. Chaque écriture de calendrier fait sonner les téléphones abonnés ;
 * une scolarité qui remanie un mardi en enverrait trente. Le bouton rassemble
 * la correction d'une matinée en une seule publication.
 *
 * **L'année entière, pas la semaine regardée.** Un calendrier à moitié rempli
 * est pire qu'un calendrier vide : il a l'air juste. La grille montre une
 * semaine ; ce qui part est la classe, toute l'année.
 *
 * La poussée est **rejouable** — identifiants stables, rien de réécrit qui
 * n'a pas bougé — donc la reprendre après chaque correction ne coûte que ce
 * qui a changé.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, gte, lte } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { baseSis } from '@/db/client';
import { classes, cohortes, matieres, periodes, personnes, seances } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { bornesDeLAnnee, SeanceIntraduisible } from '@/lib/sis/calendrier';
import { CalendrierRefuse, pousserLeCalendrier } from '@/lib/sis/poussee-calendrier';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

export async function POST(request: NextRequest, context: { params: Promise<{ classeId: string }> }) {
  const verdict = await exigerEcran(request, 'edt', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { classeId } = await context.params;
  const creds = await getStalwartCredentials(request);

  if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });

  try {
    const base = baseSis();

    const [classe] = await base
      .select({ nom: classes.nom, annee: classes.annee, groupe: classes.adresseGroupe })
      .from(classes)
      .where(eq(classes.id, classeId))
      .limit(1);

    if (!classe) return NextResponse.json({ error: 'classe_inconnue' }, { status: 404 });

    if (!classe.groupe) {
      // Sans adresse de groupe, il n'y a pas de calendrier où écrire. Le dire
      // nomme ce qui manque ; l'ignorer laisserait une classe sans rien.
      return NextResponse.json({ error: 'groupe_absent' }, { status: 409 });
    }

    const { du, au } = bornesDeLAnnee(classe.annee);
    const colleur = alias(personnes, 'colleur');
    const groupeDeLaSeance = alias(cohortes, 'groupe_de_la_seance');

    const lignes = await base
      .select({
        id: seances.id,
        type: seances.type,
        debut: seances.debut,
        fin: seances.fin,
        salle: seances.salle,
        // Le groupe de la séance — TP, colle, simulation : sa cohorte (0.14).
        groupe: groupeDeLaSeance.nom,
        matiere: matieres.nom,
        libellePeriode: periodes.libelle,
        colleur: colleur.nom
      })
      .from(seances)
      .leftJoin(matieres, eq(matieres.id, seances.matiereId))
      .leftJoin(periodes, eq(periodes.id, seances.periodeId))
      .leftJoin(colleur, eq(colleur.id, seances.colleurId))
      .leftJoin(groupeDeLaSeance, eq(groupeDeLaSeance.id, seances.cohorteId))
      .where(and(eq(seances.classeId, classeId), gte(seances.debut, `${du} 00:00:00`), lte(seances.debut, `${au} 23:59:59`)))
      .orderBy(asc(seances.debut));

    const resultat = await pousserLeCalendrier(creds, { groupe: classe.groupe, seances: lignes, du, au });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'calendrier',
      objetId: classeId,
      detail: `${classe.nom} → ${classe.groupe} : ${resultat.posees} posée(s), ${resultat.corrigees} corrigée(s), ${resultat.retirees} retirée(s)`
    });

    return NextResponse.json(resultat);
  } catch (error) {
    if (error instanceof CalendrierRefuse || error instanceof SeanceIntraduisible) {
      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'refus',
        objet: 'calendrier',
        objetId: classeId,
        detail: error.code
      });

      return NextResponse.json({ error: 'calendrier_refuse', code: error.code }, { status: 502 });
    }

    logger.error('SIS : la poussée du calendrier a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
