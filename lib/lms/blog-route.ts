import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { fils, filsMessages, personnes } from '@/db/schema';
import { nomAffiche } from '@/lib/sis/noms';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { etiquettesDes, gestesSurLArticle, type Article, type Blogueur } from '@/lib/lms/articles';
import { tempsDeLecture } from '@/lib/lms/etiquettes';
import type { Mur } from '@/lib/lms/mur-route';
import type { ArticleLu, ArticleVue } from '@/components/lms/types';
import { fichiersDes } from '@/lib/lms/mur-fichiers';
import { documentDeLArticle } from '@/lib/lms/documents-publies';
import { copieDeLArticle } from '@/lib/lms/copie-d-article';
import { publicsDuLecteur } from '@/lib/lms/public-d-article';

/** Qui lit le blog : le lecteur du mur (0.36), et ce qu'il est pour le public d'un article (27 oct.). */
export async function leBlogueur(mur: Pick<Mur, 'base' | 'lecteur' | 'anneeCourante'>): Promise<Blogueur> {
  return { adresse: mur.lecteur.adresse, tenir: !!mur.lecteur.tenir, publics: await publicsDuLecteur(mur.base, mur.lecteur, mur.anneeCourante) };
}

/** Le lecteur d'articles déjà filtrés par leur public : ses gestes, sans relire ses classes. */
const dejaAtteint = (mur: Pick<Mur, 'lecteur'>): Blogueur => ({ adresse: mur.lecteur.adresse, tenir: !!mur.lecteur.tenir, publics: 'tout' });

/** Le nom de chaque adresse connue, `Prénom NOM`. */
export async function nomsDes(base: Mur['base'], adresses: string[]): Promise<Map<string, string>> {
  if (!adresses.length) return new Map();
  const lignes = await base.select({ email: personnes.email, prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(inArray(personnes.email, adresses));
  return new Map(lignes.map((n) => [n.email.toLowerCase(), nomAffiche(n.prenom, n.nom)]));
}

/** **Les cartes** : noms, dates murales, étiquettes, temps de lecture, commentaires, menu. */
export async function vuesDesArticles(mur: Pick<Mur, 'base' | 'fuseau' | 'lecteur'>, articles: Article[]): Promise<ArticleVue[]> {
  const { base } = mur;
  const ids = articles.map((a) => a.id);
  const qui = dejaAtteint(mur);
  const [noms, etiquettes, comptes, fichiers] = await Promise.all([
    nomsDes(base, [...new Set(articles.map((a) => a.auteur))]),
    etiquettesDes(base, ids),
    ids.length
      ? base
          .select({ id: fils.objetId, n: sql<number>`count(*)::int` })
          .from(fils)
          .innerJoin(filsMessages, eq(filsMessages.filId, fils.id))
          .where(and(eq(fils.nature, 'article'), inArray(fils.objetId, ids), isNull(filsMessages.masqueLe)))
          .groupBy(fils.objetId)
      : [],
    // Ses fichiers et son illustration (0.66).
    fichiersDes(base, 'article', ids)
  ]);
  const commentaires = new Map(comptes.map((c) => [c.id, c.n]));
  const mural = (d: Date | null) => (d ? heureMuraleDuCentre(d, mur.fuseau) : null);
  return articles.map((a) => {
    const g = gestesSurLArticle(qui, a);
    return {
      id: a.id,
      auteur: a.auteur,
      nom: noms.get(a.auteur.toLowerCase()) ?? a.auteur,
      titre: a.titre,
      resume: a.resume,
      publieLe: mural(a.publieLe),
      creeLe: heureMuraleDuCentre(a.creeLe, mur.fuseau),
      modifieLe: mural(a.modifieLe),
      epingle: !!a.epingleLe,
      minutes: tempsDeLecture(a.texte),
      etiquettes: etiquettes.get(a.id) ?? [],
      commentaires: commentaires.get(a.id) ?? 0,
      gestes: { modifier: g.modifier, retirer: g.retirer, epingler: g.epingler },
      fichiers: fichiers.get(a.id)?.fichiers ?? [],
      illustration: fichiers.get(a.id)?.illustration ?? null,
      // Le public visé ; vide, tout le centre (27 oct.).
      public: { filieres: a.filieres, annees: a.annees }
    };
  });
}

/** **Un article ouvert** : sa carte, son texte, et si qui lit y commente. */
export async function articleLu(mur: Pick<Mur, 'base' | 'fuseau' | 'lecteur'>, a: Article, page = ''): Promise<ArticleLu> {
  const [vue] = await vuesDesArticles(mur, [a]);
  const commenter = gestesSurLArticle(dejaAtteint(mur), a).commenter;
  // Sa copie (0.36.2) fait foi ; un article pas encore repris se lit comme avant — son texte, ou le document lié (0.32.15).
  const lien = a.copie ?? a.document;
  if (!lien) return { ...vue, texte: a.texte, commenter };
  const d = a.copie ? await copieDeLArticle(mur.base, a.copie, page) : await documentDeLArticle(mur.base, a.auteur, lien, page);
  if (!d) return { ...vue, texte: '', commenter, document: null };
  return { ...vue, texte: d.lu.texte, commenter, document: { id: lien, nom: d.ouvert.nom, fichiers: d.lu.fichiers, projet: d.projet, page: d.projet ? page : '' } };
}
