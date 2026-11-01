import { and, desc, eq, inArray, isNotNull, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { lmsArticles, lmsArticlesEtiquettes } from '@/db/schema';
import { etiquettesDuTexte } from '@/lib/lms/etiquettes';
import { cheminDePage, cheminDuTitre, type PageEcrite } from '@/lib/lms/pages-d-article';
import { atteint, type PublicDArticle, type PublicsDuLecteur } from '@/lib/lms/public-d-article';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Le blog** (chantier 0.36) — qui lit un article, qui l'écrit, le modifie,
 * le retire, l'épingle ; la lecture du blog, ses étiquettes.
 *
 * - **lire** : tout le monde, un article publié ; son auteur, son brouillon ;
 * - **modifier** : l'auteur ; **retirer** : l'auteur, son brouillon, et le
 *   superStaff (0.36.2) ;
 *   **épingler** : le superStaff, un article publié ;
 * - **commenter** : qui lit un article publié ; l'auteur **modère**.
 */
export interface Blogueur {
  adresse: string;
  /** `tenir_le_mur` : le superStaff (0.34.3). */
  tenir: boolean;
  /** Ce qu'il est, pour le public d'un article (27 oct.) : ses couples (filière, année), ou `tout`. */
  publics: PublicsDuLecteur;
}

export type Article = typeof lmsArticles.$inferSelect;

/** **La rubrique** (0.63) : l'écran du blog où l'article se lit. */
export type Rubrique = 'article' | 'tutoriel';
export const RUBRIQUES: readonly Rubrique[] = ['article', 'tutoriel'];
export const rubriqueDe = (v: unknown): Rubrique => (v === 'tutoriel' ? 'tutoriel' : 'article');

export interface GestesSurLArticle {
  lire: boolean;
  modifier: boolean;
  retirer: boolean;
  epingler: boolean;
  commenter: boolean;
  moderer: boolean;
}

export function gestesSurLArticle(qui: Blogueur, a: Pick<Article, 'auteur' | 'publieLe' | 'retireLe' | 'filieres' | 'annees'>): GestesSurLArticle {
  const auteur = a.auteur === qui.adresse;
  const publie = !!a.publieLe;
  // Un article qui vise d'autres filières ou d'autres années ne se lit pas (27 oct.).
  const lire = !a.retireLe && (publie || auteur) && atteint(qui.publics, qui.adresse, a);
  return {
    lire,
    modifier: lire && auteur,
    // Publié, il n'est plus à son auteur de le retirer (0.36.2) : qui tient le Mur le retire.
    retirer: lire && ((auteur && !publie) || qui.tenir),
    epingler: lire && publie && qui.tenir,
    commenter: lire && publie,
    moderer: lire && auteur
  };
}

/** Ce qui se lit : non retiré, publié — ou le brouillon de qui lit — et qui l'atteint, par son public. */
function lisibles(qui: Blogueur): SQL | undefined {
  return and(isNull(lmsArticles.retireLe), or(isNotNull(lmsArticles.publieLe), eq(lmsArticles.auteur, qui.adresse)), atteintEnSql(qui));
}

/** `atteint`, en SQL : la même règle, pour la liste. */
function atteintEnSql(qui: Blogueur): SQL | undefined {
  if (qui.publics === 'tout') return undefined;
  const aTous = sql`(cardinality(${lmsArticles.filieres}) = 0 AND cardinality(${lmsArticles.annees}) = 0)`;
  const couples = qui.publics.map(
    (p) => sql`((cardinality(${lmsArticles.filieres}) = 0 OR ${p.filiere} = ANY(${lmsArticles.filieres})) AND (cardinality(${lmsArticles.annees}) = 0 OR ${p.annee}::int = ANY(${lmsArticles.annees})))`
  );
  return or(eq(lmsArticles.auteur, qui.adresse), aTous, ...couples);
}

/** Le titre, le résumé et le texte, en français sans accents (0129) ; des mots vides seuls ne cherchent rien. */
function trouvePar(requete: string): SQL {
  return sql`(numnode(to_tsquery('francais_sans_accents', ${requete})) = 0 OR to_tsvector('francais_sans_accents', concat_ws(' ', ${lmsArticles.titre}, ${lmsArticles.resume}, ${lmsArticles.texte})) @@ to_tsquery('francais_sans_accents', ${requete}))`;
}

export interface TriDuBlog {
  rubrique?: Rubrique;
  requete?: string | null;
  /** Les clés d'étiquettes : l'une ou l'autre. */
  etiquettes?: string[];
  /** Les adresses des auteurs : l'un ou l'autre. */
  auteurs?: string[];
}

/**
 * **Le blog**, page par page : les épinglés en tête, puis le plus récent —
 * un brouillon à sa date de création. Par rang, comme le mur.
 */
export async function lireLeBlog(base: Base, qui: Blogueur, depuis: number, limite: number, tri: TriDuBlog = {}): Promise<Article[]> {
  return base
    .select()
    .from(lmsArticles)
    .where(
      and(
        lisibles(qui),
        tri.rubrique ? eq(lmsArticles.rubrique, tri.rubrique) : undefined,
        tri.etiquettes?.length
          ? inArray(lmsArticles.id, base.select({ id: lmsArticlesEtiquettes.articleId }).from(lmsArticlesEtiquettes).where(inArray(lmsArticlesEtiquettes.cle, tri.etiquettes)))
          : undefined,
        tri.auteurs?.length ? inArray(lmsArticles.auteur, tri.auteurs) : undefined,
        tri.requete ? trouvePar(tri.requete) : undefined
      )
    )
    .orderBy(sql`${lmsArticles.epingleLe} DESC NULLS LAST`, desc(sql`coalesce(${lmsArticles.publieLe}, ${lmsArticles.creeLe})`), desc(lmsArticles.id))
    .offset(depuis)
    .limit(limite);
}

/** Un article, s'il existe. */
export async function lireLArticle(base: Base, id: string): Promise<Article | null> {
  const [a] = await base.select().from(lmsArticles).where(eq(lmsArticles.id, id)).limit(1);
  return a ?? null;
}

/** Les étiquettes de quelques articles, rangées par article. */
export async function etiquettesDes(base: Base, ids: string[]): Promise<Map<string, string[]>> {
  const parArticle = new Map<string, string[]>(ids.map((id) => [id, []]));
  if (!ids.length) return parArticle;
  const lignes = await base.select().from(lmsArticlesEtiquettes).where(inArray(lmsArticlesEtiquettes.articleId, ids));
  for (const l of lignes) parArticle.get(l.articleId)?.push(l.libelle);
  return parArticle;
}

/**
 * **Le pied de page** : les étiquettes des articles publiés, chacune avec son
 * compte, les plus employées d'abord. Une étiquette s'affiche comme sa
 * première occurrence, dans l'article le plus ancien.
 */
export async function nuageDEtiquettes(base: Base, rubrique?: Rubrique): Promise<Array<{ cle: string; libelle: string; n: number }>> {
  const lignes = await base
    .select({
      cle: lmsArticlesEtiquettes.cle,
      libelle: sql<string>`(array_agg(${lmsArticlesEtiquettes.libelle} ORDER BY ${lmsArticles.publieLe}))[1]`,
      n: sql<number>`count(*)::int`
    })
    .from(lmsArticlesEtiquettes)
    .innerJoin(lmsArticles, eq(lmsArticles.id, lmsArticlesEtiquettes.articleId))
    .where(and(isNull(lmsArticles.retireLe), isNotNull(lmsArticles.publieLe), rubrique ? eq(lmsArticles.rubrique, rubrique) : undefined))
    .groupBy(lmsArticlesEtiquettes.cle)
    .orderBy(sql`count(*) DESC`, lmsArticlesEtiquettes.cle);
  return lignes;
}

/** Les auteurs des articles publiés. */
export async function auteursDuBlog(base: Base, rubrique?: Rubrique): Promise<string[]> {
  const lignes = await base
    .selectDistinct({ auteur: lmsArticles.auteur })
    .from(lmsArticles)
    .where(and(isNull(lmsArticles.retireLe), isNotNull(lmsArticles.publieLe), rubrique ? eq(lmsArticles.rubrique, rubrique) : undefined));
  return lignes.map((l) => l.auteur);
}

export interface Ecrit {
  titre: string;
  resume: string;
  /** Les pages jointes : ce que la recherche lit (0.36.2). */
  texte: string;
  /**
   * Ses documents, tels qu'écrits dans la modale (0.36.2) : le principal en
   * tête, puis les pages d'un projet, chacun à son chemin dans la copie.
   */
  pages: PageEcrite[];
  /** Le document du Contenu d'où les pages viennent d'être prises : ses images suivent dans la copie. */
  source?: string;
  /** Publier ; sinon, un brouillon. */
  publier: boolean;
  /** L'écran où il s'écrit ; réécrit, il garde la sienne. */
  rubrique: Rubrique;
  /** À qui il s'adresse ; vide, tout le centre (27 oct.). */
  public?: PublicDArticle;
}

const PAGES_MAX = 60;

/**
 * Le titre, le résumé, les pages, bornés ; le champ qui manque, s'il en
 * manque un. `texte` seul vaut une page au nom du titre ; `document` (un
 * client d'avant 0.36.2) vaut une source sans pages, lues à la copie. Pur.
 */
export function lireLEcrit(corps: Record<string, unknown>): Ecrit | { manque: 'titre' | 'resume' | 'texte' } {
  const titre = typeof corps.titre === 'string' ? corps.titre.trim().slice(0, 200) : '';
  const resume = typeof corps.resume === 'string' ? corps.resume.replace(/\s+/g, ' ').trim().slice(0, 300) : '';
  const brut = typeof corps.source === 'string' ? corps.source : corps.document;
  const source = typeof brut === 'string' && brut.trim() ? brut.trim().slice(0, 200) : undefined;
  const lues = Array.isArray(corps.pages)
    ? corps.pages.slice(0, PAGES_MAX).flatMap((p) => {
        const x = p as { chemin?: unknown; texte?: unknown };
        const chemin = x.chemin === '' ? cheminDuTitre(titre) : typeof x.chemin === 'string' ? cheminDePage(x.chemin) : null;
        return chemin && typeof x.texte === 'string' ? [{ chemin, texte: x.texte.slice(0, 200_000) }] : [];
      })
    : typeof corps.texte === 'string' && corps.texte.trim()
      ? [{ chemin: cheminDuTitre(titre), texte: corps.texte.trim().slice(0, 50000) }]
      : [];
  // Un chemin pris deux fois : le premier l'emporte.
  const pages = lues.filter((p, i) => lues.findIndex((q) => q.chemin === p.chemin) === i);
  if (!titre) return { manque: 'titre' };
  if (!resume) return { manque: 'resume' };
  if (!pages.some((p) => p.texte.trim()) && !source) return { manque: 'texte' };
  return { titre, resume, texte: pages.map((p) => p.texte).join('\n\n'), pages, publier: corps.publier === true, rubrique: rubriqueDe(corps.rubrique), ...(source ? { source } : {}) };
}

/**
 * **Écrire un article, ou le réécrire** : lui, et l'index de ses étiquettes,
 * d'un seul geste. Publié une fois, il garde sa date de publication ;
 * repassé en brouillon, il la perd.
 */
export async function enregistrer(base: Base, e: Ecrit & { id?: string; auteur: string; copie: string }, avant?: Article): Promise<string> {
  const id = e.id ?? crypto.randomUUID();
  const maintenant = new Date();
  const publieLe = e.publier ? (avant?.publieLe ?? maintenant) : null;
  await base.transaction(async (tx) => {
    if (avant) {
      await tx
        .update(lmsArticles)
        .set({ titre: e.titre, resume: e.resume, texte: e.texte, document: null, copie: e.copie, publieLe, ...(e.public ? { filieres: e.public.filieres, annees: e.public.annees } : {}), modifieLe: avant.publieLe && publieLe ? maintenant : null, ...(publieLe ? {} : { epingleLe: null, epinglePar: null }) })
        .where(eq(lmsArticles.id, id));
      await tx.delete(lmsArticlesEtiquettes).where(eq(lmsArticlesEtiquettes.articleId, id));
    } else {
      await tx.insert(lmsArticles).values({ id, auteur: e.auteur, rubrique: e.rubrique, titre: e.titre, resume: e.resume, texte: e.texte, copie: e.copie, publieLe, filieres: e.public?.filieres ?? [], annees: e.public?.annees ?? [] });
    }
    const etiquettes = etiquettesDuTexte(e.texte);
    if (etiquettes.length) await tx.insert(lmsArticlesEtiquettes).values(etiquettes.map((t) => ({ articleId: id, cle: t.cle, libelle: t.libelle })));
  });
  return id;
}
