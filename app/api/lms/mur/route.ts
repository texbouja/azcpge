import { NextRequest, NextResponse } from 'next/server';
import { elevesDuPublic, lienDAvis, notifierLesEleves } from '@/lib/notifications/aux-eleves';
import {
  adressesDuPublic,
  courrierDAnnonce,
  emettre,
  pageDeLAnnonce,
  facettesDuMur,
  lireLeFlux,
  lireLesFiltresDuMur,
  requeteDeRecherche,
  retenueParLeFiltre,
  valeursDuFiltre
} from '@/lib/lms/annonces';
import { exigerLeMur, publicDemande, titreEtTexte, vuesDesAnnonces } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';
import { origineDe } from '@/lib/lms/origine';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { expedierCourrier } from '@/lib/sis/courrier';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

const PAGE = 20;

/**
 * GET /api/lms/mur?depuis=<rang>&q=<mots>&f=<critere:valeur>… — **les
 * annonces** (chantier 0.34, lot 2) : celles de l'année que qui demande peut
 * lire, la plus récente en tête, vingt par page. `suite` : le rang de la page
 * d'après. `q` cherche dans le texte, `f` filtre (0.34.1) ; la première page
 * porte les valeurs que le filtre propose.
 */
export async function GET(request: NextRequest) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const depuis = Math.max(0, Number.parseInt(request.nextUrl.searchParams.get('depuis') ?? '0', 10) || 0);
    const p = request.nextUrl.searchParams;
    const filtres = lireLesFiltresDuMur(p.getAll('f'));
    const facettes = depuis === 0 || filtres.length ? await facettesDuMur(mur.base, mur.lecteur, mur.anneeCourante) : null;
    const ids = facettes && filtres.length ? [...facettes].filter(([, f]) => retenueParLeFiltre(f, filtres)).map(([id]) => id) : undefined;
    const annonces = await lireLeFlux(mur.base, mur.lecteur, mur.anneeCourante, depuis, PAGE, { requete: requeteDeRecherche(p.get('q') ?? ''), ids });
    return NextResponse.json({
      annonces: await vuesDesAnnonces(mur, mur.lecteur, annonces),
      suite: annonces.length === PAGE ? depuis + PAGE : null,
      annoncer: mur.annoncer,
      ...(depuis === 0 && facettes ? { valeurs: valeursDuFiltre(facettes.values()) } : {})
    });
  } catch (error) {
    return echec(error);
  }
}

/**
 * POST /api/lms/mur — **Nouvelle annonce** (lot 3) : `{ titre, texte,
 * classeIds, eleves, professeurs }`. Le public se vérifie contre ce que la
 * modale propose ; une classe dont tous les élèves sont cochés est retenue
 * comme classe. Un courrier part à chacun, en copie cachée (plan § 3).
 */
export async function POST(request: NextRequest) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    if (!mur.annoncer) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const creds = await getStalwartCredentials(request);
    if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });

    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const ecrit = titreEtTexte(corps);
    if ('manque' in ecrit) return NextResponse.json({ error: `${ecrit.manque}_manquant`, champs: [ecrit.manque] }, { status: 400 });
    const { titre, texte } = ecrit;

    const pub = await publicDemande(mur, corps);
    if (!pub.classes.length && !pub.personnes.length) return NextResponse.json({ error: 'public_vide', champs: ['public'] }, { status: 400 });

    const id = await emettre(mur.base, { auteur: mur.lecteur.adresse, annee: mur.anneeCourante, origine: 'libre', titre, texte, ...pub });

    // Le courrier est le porteur de notification (0.04.2). Un courrier qui
    // échoue ne retire pas l'annonce : elle est au Flux.
    const adresses = (await adressesDuPublic(mur.base, pub)).filter((a) => a !== mur.lecteur.adresse.toLowerCase());
    const lien = lienDAvis(pageDeLAnnonce(origineDe(request), id));
    if (adresses.length) {
      await expedierCourrier(creds, { destinataire: mur.lecteur.adresse, copiesCachees: adresses, ...courrierDAnnonce(titre, lien), lien }).catch((error) =>
        logger.error('LMS : le courrier de l’annonce n’est pas parti', { error: error instanceof Error ? error.message : 'inconnu' })
      );
    }
    // Les élèves du public sont notifiés (0.04.8) ; les autres membres, non.
    await notifierLesEleves(await elevesDuPublic(mur.base, pub), { titre: 'Annonce', texte: titre, lien: `/mur/annonces/${id}` }, `annonce:${id}`, { auteur: mur.lecteur.adresse });
    await tracer({
      sujet: mur.lecteur.adresse,
      role: mur.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'lms_annonce',
      objetId: id,
      detail: `${pub.classes.length} classe(s) · ${pub.personnes.length} nommé(s) · ${adresses.length} adresse(s)`
    });
    return NextResponse.json({ id, envoyes: adresses.length }, { status: 201 });
  } catch (error) {
    return echec(error);
  }
}
