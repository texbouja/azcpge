import { NextRequest, NextResponse } from 'next/server';
import {
  adressesDuPublic,
  emettre,
  facettesDuMur,
  lireLeFlux,
  lireLesFiltresDuMur,
  publicRetenu,
  requeteDeRecherche,
  retenueParLeFiltre,
  valeursDuFiltre
} from '@/lib/lms/annonces';
import { exigerLeMur, publicPossible, vuesDesAnnonces } from '@/lib/lms/mur-route';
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

const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : []);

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
    const titre = typeof corps.titre === 'string' ? corps.titre.trim().slice(0, 200) : '';
    const texte = typeof corps.texte === 'string' ? corps.texte.trim().slice(0, 10000) : '';
    if (!titre) return NextResponse.json({ error: 'titre_manquant', champs: ['titre'] }, { status: 400 });
    if (!texte) return NextResponse.json({ error: 'texte_manquant', champs: ['texte'] }, { status: 400 });

    const possible = await publicPossible(mur.base, mur.anneeCourante);
    const classeIds = ids(corps.classeIds).filter((c) => possible.classes.some((x) => x.id === c));
    const inscritsParClasse = new Map(possible.classes.map((c) => [c.id, possible.eleves.filter((e) => e.classeIds.includes(c.id)).map((e) => e.id)]));
    const eleves = publicRetenu(classeIds, ids(corps.eleves), inscritsParClasse);
    const professeurs = ids(corps.professeurs).filter((p) => possible.professeurs.some((x) => x.id === p));
    const pub = { classes: eleves.classes, cohortes: [], personnes: [...eleves.personnes, ...professeurs] };
    if (!pub.classes.length && !pub.personnes.length) return NextResponse.json({ error: 'public_vide', champs: ['public'] }, { status: 400 });

    const id = await emettre(mur.base, { auteur: mur.lecteur.adresse, annee: mur.anneeCourante, origine: 'libre', titre, texte, ...pub });

    // Le courrier est le porteur de notification (0.04.2). Un courrier qui
    // échoue ne retire pas l'annonce : elle est au Flux.
    const adresses = (await adressesDuPublic(mur.base, pub)).filter((a) => a !== mur.lecteur.adresse.toLowerCase());
    const lien = `${origineDe(request)}/lms/annonces`;
    if (adresses.length) {
      await expedierCourrier(creds, { destinataire: mur.lecteur.adresse, copiesCachees: adresses, sujet: titre, corps: `${texte}\n\n${lien}`, lien }).catch((error) =>
        logger.error('LMS : le courrier de l’annonce n’est pas parti', { error: error instanceof Error ? error.message : 'inconnu' })
      );
    }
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
