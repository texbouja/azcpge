import { eq } from 'drizzle-orm';
import { lmsArticles } from '@/db/schema';
import type { Acteur } from '@/lib/lms/acces';
import { enregistrer, rubriqueDe, type Article, type Ecrit, type Rubrique } from '@/lib/lms/articles';
import { creer, dossierEnfant, lireNoeuds, modifier, nomPourLeDrive, sousArbre, supprimer, type Noeud } from '@/lib/lms/fichiers';
import { documentsDe, imagesDuDossier, lireLeTexte, reel, type Files } from '@/lib/lms/contenu';
import { acteurDe, laPageDuProjet, ouvrirLeDocument, projetDuDocument, texteDuDocument, type DocumentOuvert } from '@/lib/lms/documents-publies';
import { dossier, lAcces } from '@/lib/lms/mur-fichiers';
import { cheminDuTitre, type PageEcrite } from '@/lib/lms/pages-d-article';
import { downloadFileBlob, updateFileNodeBlob, uploadFileBlob } from '@/lib/wopi/files';

/**
 * **La copie d'un article** (chantier 0.36.2) — Sadik, 1ᵉʳ nov. 2026 :
 * « Une copie est créée dans un dossier partagé spécial (Articles et
 * Tutoriels) pour l'article, que le fichier original ait été changé ou
 * pas » ; « la vérité vient de la copie ».
 *
 * Dans le compte `lms`, au nom du compte des tâches : `Articles/` et
 * `Tutoriels/`, partagées en entier à son titulaire comme `Mur/` (0.66) ; un
 * dossier par article, ses documents à leur chemin — la racine d'un projet
 * et ses pages —, et leurs images. Elle se lit comme un document du Contenu
 * (`DocumentOuvert`) : un projet s'y déroule de la même façon.
 */
type Base = Acteur['base'];

const RACINES: Record<Rubrique, string> = { article: 'Articles', tutoriel: 'Tutoriels' };
const MD = /\.md$/i;

/** Le nom du dossier d'un article : son titre, puis le début de son identifiant — deux titres égaux ne se heurtent pas. Pur. */
export const nomDuDossier = (titre: string, id: string) => nomPourLeDrive(`${titre.slice(0, 80)} — ${id.slice(0, 8)}`);

/** Les Files d'une copie : son sous-arbre, le dossier de l'article pour racine. */
function filesDeLaCopie(lms: string, noeuds: Noeud[]): Files {
  return { compte: lms, noeuds, comptes: new Map(), racine: noeuds[0]?.id ?? '' };
}

/** **Le compte des tâches, en acteur** : il lit les copies, rien d'autre. */
async function acteurDesTaches(base: Base) {
  const a = await lAcces();
  return { a, acteur: await acteurDe(base, a.creds, a.creds.username) };
}

/**
 * **Ouvrir la copie** : son document principal, comme un document du
 * Contenu. Nul si elle n'est plus là.
 */
export async function ouvrirLaCopie(base: Base, copie: string): Promise<DocumentOuvert | null> {
  const { a, acteur } = await acteurDesTaches(base);
  const [principal] = await lireNoeuds(a.creds, a.lms, [copie]);
  if (!principal?.parentId) return null;
  const f = filesDeLaCopie(a.lms, await sousArbre(a.creds, a.lms, principal.parentId));
  const d = documentsDe(f).find((x) => x.id === copie);
  return d ? { acteur, f, id: d.id, nom: d.nom, parentId: d.parentId } : null;
}

/**
 * **La copie d'un article, à lire** : son document principal, et la page
 * voulue d'un projet ; nul si elle n'est plus là, ou que le sommaire ne
 * nomme pas la page. La forme de `documentDeLArticle` (0.32.15).
 */
export async function copieDeLArticle(base: Base, copie: string, page: string) {
  const ouvert = await ouvrirLaCopie(base, copie);
  if (!ouvert) return null;
  const racine = await texteDuDocument(ouvert);
  const p = await projetDuDocument(ouvert, racine.texte);
  const lue = p ? laPageDuProjet(ouvert, p, page) : page ? null : ouvert;
  if (!lue) return null;
  return { ouvert, racine, projet: p?.projet ?? null, page: lue, lu: lue === ouvert ? racine : await texteDuDocument(lue) };
}

/** Le chemin d'un document de la copie, depuis le dossier de l'article. */
function cheminDans(f: Files, id: string): string {
  const morceaux: string[] = [];
  let n = f.noeuds.find((x) => x.id === id);
  for (let garde = 0; n && n.parentId && garde < 16; garde++) {
    morceaux.push(n.name);
    n = f.noeuds.find((x) => x.id === n!.parentId);
  }
  return morceaux.reverse().join('/');
}

/**
 * **Les pages d'un document ouvert** — de la copie, ou du Contenu de son
 * auteur : le document, puis les pages que son sommaire nomme, dans son
 * ordre ; chacune à son chemin depuis le dossier du document.
 */
export async function lesPages(o: DocumentOuvert): Promise<PageEcrite[]> {
  const racine = await lireLeTexte(o.acteur, o.f, o.id);
  const pages: PageEcrite[] = [{ chemin: o.nom, texte: racine }];
  const p = await projetDuDocument(o, racine);
  for (const x of p?.projet.ordre ?? []) {
    const page = x.trouvee ? laPageDuProjet(o, p!, x.chemin) : null;
    if (page && page.id !== o.id && !pages.some((y) => y.chemin === `${x.chemin}.md`)) pages.push({ chemin: `${x.chemin}.md`, texte: await lireLeTexte(o.acteur, o.f, page.id) });
  }
  return pages;
}

/** Les images d'un document ouvert et de ses pages : chacune à son chemin depuis le dossier du document. */
async function lesImages(o: DocumentOuvert, pages: PageEcrite[]): Promise<Array<{ chemin: string; noeud: Noeud }>> {
  const p = await projetDuDocument(o, pages[0]?.texte ?? '');
  const dossiers = new Map<string, string>([['', o.parentId]]);
  for (const page of pages.slice(1)) {
    const d = p?.documents.get(page.chemin.replace(MD, ''));
    const sous = page.chemin.split('/').slice(0, -1).join('/');
    if (d && !dossiers.has(sous)) dossiers.set(sous, d.parentId);
  }
  return [...dossiers].flatMap(([sous, parentId]) => imagesDuDossier(o.f, parentId).map((noeud) => ({ chemin: sous ? `${sous}/${noeud.name}` : noeud.name, noeud })));
}

/**
 * **Écrire la copie** : les pages à leur chemin — la première est le
 * document principal —, créées ou réécrites ; un document que la liste ne
 * nomme plus s'en va. `source` : le document du Contenu d'où les pages
 * viennent d'être prises — le dossier se vide d'abord, et ses images
 * suivent. Rend le FileNode du document principal.
 */
export async function ecrireLaCopie(
  base: Base,
  article: { id: string; titre: string; rubrique: Rubrique },
  pages: PageEcrite[],
  source?: DocumentOuvert | null
): Promise<string> {
  const { a } = await acteurDesTaches(base);
  const racine = await dossier(base, a, `blog:racine:${article.rubrique}`, RACINES[article.rubrique], null);
  const ici = await dossier(base, a, `blog:article:${article.id}`, nomDuDossier(article.titre, article.id), racine);
  let noeuds = await sousArbre(a.creds, a.lms, ici);
  // Le titre changé, le dossier le suit.
  const nom = nomDuDossier(article.titre, article.id);
  if (noeuds[0] && noeuds[0].name !== nom) await modifier(a.creds, a.lms, { [ici]: { name: nom } });
  if (source) {
    await supprimer(a.creds, a.lms, noeuds.filter((n) => n.parentId === ici).map((n) => n.id));
    noeuds = noeuds.slice(0, 1);
  }

  /** Le dossier d'un chemin, créé s'il manque. */
  const dossierDe = async (chemin: string) => {
    let parent = ici;
    for (const s of chemin.split('/').slice(0, -1)) parent = await dossierEnfant(a.creds, a.lms, noeuds, parent, s);
    return parent;
  };
  /** Un fichier à son chemin : réécrit s'il y est, créé sinon. */
  const poser = async (chemin: string, octets: ArrayBuffer, type: string) => {
    const parentId = await dossierDe(chemin);
    const nomDuFichier = nomPourLeDrive(chemin.split('/').pop() ?? '');
    const { blobId } = await uploadFileBlob(a.creds, a.lms, octets, type);
    const present = noeuds.find((n) => n.parentId === parentId && n.name === nomDuFichier && n.blobId);
    if (present) {
      await updateFileNodeBlob(a.creds, a.lms, present.id, blobId);
      return present.id;
    }
    const [id] = await creer(a.creds, a.lms, [{ name: nomDuFichier, parentId, blobId, type }]);
    noeuds.push({ id, name: nomDuFichier, parentId, blobId, type });
    return id;
  };

  const ecrits: string[] = [];
  for (const p of pages) ecrits.push(await poser(p.chemin, new Uint8Array(Buffer.from(p.texte, 'utf8')).buffer, 'text/markdown'));
  if (source) {
    for (const { chemin, noeud } of await lesImages(source, pages)) {
      if (!noeud.blobId) continue;
      const r = await downloadFileBlob(source.acteur.creds, reel(source.f, noeud.id).compte, noeud.blobId, noeud.name, noeud.type ?? 'application/octet-stream');
      if (r.ok) await poser(chemin, await r.arrayBuffer(), noeud.type ?? 'application/octet-stream');
    }
  } else {
    const garde = new Set(ecrits);
    const perimes = noeuds.filter((n) => n.blobId && MD.test(n.name) && !garde.has(n.id)).map((n) => n.id);
    await supprimer(a.creds, a.lms, perimes);
  }
  return ecrits[0];
}

/** Les pages de la copie d'un article, pour la modale ; nul si elle n'est plus là. */
export async function pagesDeLaCopie(base: Base, copie: string): Promise<PageEcrite[] | null> {
  const o = await ouvrirLaCopie(base, copie);
  if (!o) return null;
  const pages = await lesPages(o);
  // Le principal au chemin de son nom ; les autres documents du dossier, s'il y en a hors du sommaire, ne se perdent pas.
  const nommes = new Set(pages.map((p) => p.chemin));
  for (const d of documentsDe(o.f)) {
    const chemin = cheminDans(o.f, d.id);
    if (d.id !== o.id && !nommes.has(chemin)) pages.push({ chemin, texte: await lireLeTexte(o.acteur, o.f, d.id) });
  }
  return pages;
}

/** Un document du Contenu de l'auteur, ouvert à son nom : la source d'une copie. */
export async function laSource(base: Base, auteur: string, document: string): Promise<DocumentOuvert | null> {
  const acteur = await acteurDe(base, null, auteur);
  return ouvrirLeDocument(acteur, auteur, document);
}

/** Désigner la copie d'un article. */
export async function poserLaCopie(base: Base, id: string, copie: string): Promise<void> {
  await base.update(lmsArticles).set({ copie }).where(eq(lmsArticles.id, id));
}

export class CopieRefusee extends Error {
  constructor(readonly code: 'document_introuvable') {
    super(code);
    this.name = 'CopieRefusee';
  }
}

/**
 * **Écrire un article et sa copie** : la copie d'abord — un échec ne laisse
 * aucune ligne sans elle —, puis la base. Sans pages, celles de la source,
 * ou le texte à une page. Un article d'avant 0.36.2, lié à Contenu, garde
 * son document pour source à sa première copie : ses images suivent.
 */
export async function enregistrerAvecSaCopie(base: Base, e: Omit<Ecrit, 'pages'> & { pages?: PageEcrite[]; id?: string; auteur: string }, avant?: Article): Promise<string> {
  const id = e.id ?? crypto.randomUUID();
  const voulue = e.source ?? (avant && !avant.copie && avant.document ? avant.document : undefined);
  const source = voulue ? await laSource(base, e.auteur, voulue) : null;
  if (e.source && !source) throw new CopieRefusee('document_introuvable');
  const pages = e.pages?.length ? e.pages : source ? await lesPages(source) : [{ chemin: cheminDuTitre(e.titre), texte: e.texte }];
  const copie = await ecrireLaCopie(base, { id, titre: e.titre, rubrique: avant ? rubriqueDe(avant.rubrique) : e.rubrique }, pages, source);
  return enregistrer(base, { ...e, id, pages, texte: pages.map((p) => p.texte).join('\n\n'), copie }, avant);
}
