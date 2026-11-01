import { NextRequest, NextResponse } from 'next/server';
import { notifierLArticle } from '@/lib/notifications/articles';
import { auteursDuBlog, lireLEcrit, lireLeBlog, nuageDEtiquettes, rubriqueDe } from '@/lib/lms/articles';
import { cleDEtiquette } from '@/lib/lms/etiquettes';
import { requeteDeRecherche } from '@/lib/lms/annonces';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { CopieRefusee, enregistrerAvecSaCopie } from '@/lib/lms/copie-d-article';
import { leBlogueur, nomsDes, vuesDesArticles } from '@/lib/lms/blog-route';
import { echec } from '@/lib/lms/reponses';
import { tracer } from '@/lib/sis/trace';
import { lireLePublic, publicsOfferts } from '@/lib/lms/public-d-article';

const PAGE = 20;

/**
 * GET /api/lms/blog?rubrique=<article|tutoriel>&depuis=<rang>&q=<mots>&f=<auteur|etiquette:valeur>… —
 * **le blog** (chantier 0.36) : les articles publiés d'une rubrique (0.63), et
 * les brouillons de qui demande ; les épinglés en tête. La première page porte les valeurs du
 * filtre et les étiquettes du pied de page.
 */
export async function GET(request: NextRequest) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const p = request.nextUrl.searchParams;
    const rubrique = rubriqueDe(p.get('rubrique'));
    const depuis = Math.max(0, Number.parseInt(p.get('depuis') ?? '0', 10) || 0);
    const filtres = p.getAll('f').flatMap((f) => {
      const i = f.indexOf(':');
      const critere = f.slice(0, i);
      return i > 0 && (critere === 'auteur' || critere === 'etiquette') ? [{ critere, valeur: f.slice(i + 1) }] : [];
    });

    const [auteurs, nuage] = await Promise.all([auteursDuBlog(mur.base, rubrique), nuageDEtiquettes(mur.base, rubrique)]);
    const noms = await nomsDes(mur.base, auteurs);
    const nomDe = (a: string) => noms.get(a.toLowerCase()) ?? a;
    const voulus = filtres.filter((f) => f.critere === 'auteur').map((f) => f.valeur);
    const articles = await lireLeBlog(mur.base, (await leBlogueur(mur)), depuis, PAGE, {
      rubrique,
      requete: requeteDeRecherche(p.get('q') ?? ''),
      etiquettes: filtres.filter((f) => f.critere === 'etiquette').map((f) => cleDEtiquette(f.valeur)),
      // Un nom inconnu ne retient rien : le filtre ne s'ouvre pas pour autant.
      auteurs: voulus.length ? [...auteurs.filter((a) => voulus.includes(nomDe(a))), ...(auteurs.some((a) => voulus.includes(nomDe(a))) ? [] : ['∅'])] : undefined
    });
    return NextResponse.json({
      articles: await vuesDesArticles(mur, articles),
      suite: articles.length === PAGE ? depuis + PAGE : null,
      bloguer: mur.garde.peut('lms', 'bloguer'),
      // Ce que la modale offre pour viser un public (27 oct.).
      ...(depuis === 0 && mur.garde.peut('lms', 'bloguer') ? { publics: await publicsOfferts(mur.base, mur.anneeCourante) } : {}),
      ...(depuis === 0
        ? {
            valeurs: [
              ...auteurs.map((a) => ({ critere: 'auteur', valeur: nomDe(a) })).sort((a, b) => a.valeur.localeCompare(b.valeur, 'fr')),
              ...nuage.map((e) => ({ critere: 'etiquette', valeur: e.libelle }))
            ],
            nuage: nuage.map((e) => ({ libelle: e.libelle, n: e.n }))
          }
        : {})
    });
  } catch (error) {
    return echec(error);
  }
}

/** POST /api/lms/blog — **un article** : `{ titre, resume, pages, source?, publier, rubrique }` ; sa copie (0.36.2). Aucun courrier (plan § 1). */
export async function POST(request: NextRequest) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    if (!mur.garde.peut('lms', 'bloguer')) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const lu = lireLEcrit(corps);
    if ('manque' in lu) return NextResponse.json({ error: `${lu.manque}_manquant`, champs: [lu.manque] }, { status: 400 });
    const ecrit = lu;
    const vise = lireLePublic(corps, await publicsOfferts(mur.base, mur.anneeCourante));
    // La copie fait foi (0.36.2) : écrite d'abord, dans Articles/ ou Tutoriels/.
    const id = await enregistrerAvecSaCopie(mur.base, { ...ecrit, public: vise, auteur: mur.lecteur.adresse }).catch((e) => {
      if (e instanceof CopieRefusee) return null;
      throw e;
    });
    if (!id) return NextResponse.json({ error: 'document_introuvable', champs: ['texte'] }, { status: 400 });
    // Publié d'emblée : ses élèves sont notifiés (0.04.8).
    if (ecrit.publier) await notifierLArticle(mur.base, mur.anneeCourante, { id, titre: ecrit.titre, rubrique: ecrit.rubrique, auteur: mur.lecteur.adresse, ...vise });
    await tracer({ sujet: mur.lecteur.adresse, role: mur.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'lms_article', objetId: id, detail: ecrit.publier ? 'publie' : 'brouillon' });
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    return echec(error);
  }
}
