import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes, inscriptions, classes, affectations } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { lirePlafondsDeStalwart, plafondDe, plafondPropre } from '@/lib/sis/plafonds';
import { pousserDansAnnuaire, PousseeRefusee } from '@/lib/sis/poussee';
import { tracer } from '@/lib/sis/trace';
import { noter } from '@/lib/sis/evenements';
import { fonctionDeLaPersonne, inscritLaDirection, lireFonctions, roleDeLaPersonne } from '@/lib/sis/fonctions';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { groupesVoulusPour, lireLesGroupesTenus } from '@/lib/lms/groupes-en-base';
import { logger } from '@/lib/logger';

/**
 * POST /api/sis/personnes/[id]/compte — créer ou aligner le compte.
 *
 * **Un geste explicite, au nom de qui le fait.** Rien ne monte dans l'annuaire
 * sans que quelqu'un l'ait demandé, avec ses propres credentials : ni minuteur,
 * ni compte de service. C'est la règle de FOUNDATIONS, et c'est aussi ce qui
 * rend la trace lisible — l'annuaire sait qui a poussé.
 *
 * Le rôle poussé vient du **métier**, pas d'une case à cocher : une personne
 * qui a des affectations enseigne, et porte `tutor` ; sinon `eleve`. Laisser
 * choisir le rôle à la main, c'est laisser diverger l'annuaire du SIS.
 *
 * Les **fonctions** (scolarité, direction) font exception, parce qu'elles ne
 * s'expriment pas en cours : elles vivent en base (`lib/sis/fonctions.ts`), et
 * la même source sert au script de bascule.
 */
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'inscriptions', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await context.params;
  const creds = await getStalwartCredentials(request);

  if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });

  try {
    const base = baseSis();

    const lignes = await base
      .select({
        email: personnes.email,
        prenom: personnes.prenom,
        nom: personnes.nom,
        mailSecondaire: personnes.mailSecondaire,
        statut: personnes.statut,
        classe: classes.nom
      })
      .from(personnes)
      .leftJoin(inscriptions, eq(inscriptions.personneId, personnes.id))
      .leftJoin(classes, eq(classes.id, inscriptions.classeId))
      .where(eq(personnes.id, id))
      .limit(1);

    if (lignes.length === 0) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

    const personne = lignes[0];

    const enseigne = await base
      .select({ id: affectations.id })
      .from(affectations)
      .where(eq(affectations.personneId, id))
      .limit(1);

    // La fonction l'emporte sur le métier : sans cela, pousser une directrice
    // depuis la liste la rétrograderait en élève — rien dans ses affectations
    // ne dit qu'elle dirige.
    const fonctions = await lireFonctions();
    const role = roleDeLaPersonne({ ...personne, enseigne: enseigne.length > 0 }, fonctions);

    // Un compte de la direction ne se crée ni ne s'aligne que par
    // l'administrateur applicatif — la même règle que l'inscription.
    if (role === 'superStaff' && !inscritLaDirection(garde.session.roles)) {
      return NextResponse.json({ error: 'direction_reservee' }, { status: 403 });
    }

    // **Les groupes suivent le métier** — classe de l'année, promotions et
    // niveaux de toutes ses années, matières enseignées, direction
    // (plan 0.20, § 8). L'année se lit à l'horloge du centre.
    const configuration = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));
    const fonction = fonctionDeLaPersonne(personne, fonctions);
    const groupes = {
      voulus: await groupesVoulusPour(base, id, fonction, annee),
      tenus: await lireLesGroupesTenus(base)
    };

    const { statut, ...pousse } = personne;
    // Le garde-fou contre le disque plein, selon le statut (0.10.4).
    // Le sien d'abord, s'il en a un (lot 5).
    const plafond = (await plafondPropre(base, personne.email))?.plafond ?? plafondDe(statut, await lirePlafondsDeStalwart(base));
    const resultat = await pousserDansAnnuaire(creds, { ...pousse, role, groupes, plafond });
    if (resultat.etat === 'cree') {
      await noter(base, { sorte: 'compte_ouvert', acteur: garde.adresse, objet: 'personne', objetId: id, donnees: { role } });
    }

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'compte',
      objetId: id,
      detail: `${resultat.etat} ${role}${resultat.reserves.length ? ` (${resultat.reserves.join(',')})` : ''}`
    });

    return NextResponse.json(resultat);
  } catch (error) {
    if (error instanceof PousseeRefusee) {
      // **Un échec ne s'écrit jamais « succès ».** La base porte l'intention,
      // l'annuaire porte le fait : tant qu'il a refusé, le fait n'existe pas,
      // et l'écran doit le dire plutôt que de laisser croire.
      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'refus',
        objet: 'compte',
        objetId: id,
        detail: error.code
      });

      return NextResponse.json({ error: 'poussee_refusee', code: error.code }, { status: 502 });
    }

    logger.error('SIS : la poussée a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
