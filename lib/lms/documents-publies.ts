import { asc, eq, inArray } from 'drizzle-orm';
import { lmsDocumentsPublies } from '@/db/schema';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne } from '@/lib/identite/mode';
import type { Acteur } from '@/lib/lms/acces';
import { ContenuRefuse, documentsDe, imagesDuDossier, leDocument, lesFiles, lireLeTexte, piecesDuDocument, type Document, type Files } from '@/lib/lms/contenu';
import type { PieceTypst } from '@/lib/sis/planche';
import { arbreDuProjet, cibleDansLeProjet, estUneRacine, liensDePageEnTexte, type Projet } from '@/lib/lms/projet';

/**
 * **Les documents publiés** (chantier 0.32.5) — un document de Contenu lié
 * à une publication, sans copie : l'élève lit ce que l'auteur a enregistré,
 * rendu à la volée.
 *
 * Le document reste dans les Files de l'auteur, que le lecteur ne peut pas
 * ouvrir : le socle les lit **au nom de l'auteur**, comme la banque, une
 * fois établi que le lecteur lit la publication — et ne rend que ce
 * document, et les fichiers de son dossier.
 */
type Base = Acteur['base'];

export const MAX_DOCUMENTS = 20;

export interface DocumentLie {
  /** La ligne du lien. */
  id: string;
  /** Le FileNode, dans `Contenu/` de l'auteur. */
  document: string;
  rang: number;
}

export async function documentsDesPublications(base: Base, publicationIds: string[]): Promise<Map<string, DocumentLie[]>> {
  const par = new Map<string, DocumentLie[]>();
  if (!publicationIds.length) return par;
  const lignes = await base
    .select()
    .from(lmsDocumentsPublies)
    .where(inArray(lmsDocumentsPublies.publicationId, publicationIds))
    .orderBy(asc(lmsDocumentsPublies.rang));
  for (const l of lignes) par.set(l.publicationId, [...(par.get(l.publicationId) ?? []), { id: l.id, document: l.document, rang: l.rang }]);
  return par;
}

/** Lie des documents à une publication, à la suite de ceux qu'elle a ; un document déjà lié ne l'est pas deux fois. */
export async function lierDesDocuments(base: Base, publicationId: string, documents: string[]): Promise<void> {
  const deja = await base.select({ document: lmsDocumentsPublies.document, rang: lmsDocumentsPublies.rang }).from(lmsDocumentsPublies).where(eq(lmsDocumentsPublies.publicationId, publicationId));
  const rang = deja.reduce((m, d) => Math.max(m, d.rang + 1), 0);
  const neufs = [...new Set(documents)].filter((d) => !deja.some((x) => x.document === d));
  if (neufs.length) await base.insert(lmsDocumentsPublies).values(neufs.map((document, i) => ({ id: crypto.randomUUID(), publicationId, document, rang: rang + i })));
}

export async function delierUnDocument(base: Base, publicationId: string, lienId: string): Promise<void> {
  const [l] = await base.select().from(lmsDocumentsPublies).where(eq(lmsDocumentsPublies.id, lienId)).limit(1);
  if (l?.publicationId === publicationId) await base.delete(lmsDocumentsPublies).where(eq(lmsDocumentsPublies.id, lienId));
}

/** Les documents que l'on veut lier sont bien de qui publie, dans son Contenu. */
export async function documentsDeLActeur(acteur: Acteur, voulus: string[]): Promise<boolean> {
  if (!voulus.length) return true;
  const siens = new Set(documentsDe(await lesFiles(acteur)).map((d) => d.id));
  return voulus.every((v) => siens.has(v));
}

/** Le lecteur, agissant au nom de l'auteur : ses Files, et rien d'autre. */
export async function auNomDe(lecteur: Acteur, auteur: string): Promise<Acteur> {
  if (lecteur.adresse.toLowerCase() === auteur.toLowerCase()) return lecteur;
  const { jeton } = await jetonAuNomDe(auteur, 'lms-documents');
  return {
    ...lecteur,
    adresse: auteur,
    creds: { serverUrl: stalwartInterne(), authHeader: `Bearer ${jeton}`, username: auteur, hasSessionCookie: false, slot: 0, trusted: true }
  };
}

export interface DocumentOuvert {
  acteur: Acteur;
  f: Files;
  id: string;
  nom: string;
  parentId: string;
}

/** Un document lié, ouvert dans les Files de l'auteur ; `null` s'il n'y est plus (supprimé, sorti de Contenu). */
export async function ouvrirLeDocument(lecteur: Acteur, auteur: string, document: string): Promise<DocumentOuvert | null> {
  const acteur = await auNomDe(lecteur, auteur);
  const f = await lesFiles(acteur);
  try {
    const d = leDocument(f, document);
    return { acteur, f, id: d.id, nom: d.nom, parentId: d.parentId };
  } catch (e) {
    if (e instanceof ContenuRefuse) return null;
    throw e;
  }
}

/** Le nom de chaque document lié, lu une fois dans les Files de l'auteur ; nul pour qui n'y est plus. */
export async function nomsDesDocuments(lecteur: Acteur, auteur: string, documents: string[]): Promise<Map<string, string | null>> {
  const noms = new Map<string, string | null>();
  if (!documents.length) return noms;
  const f = await lesFiles(await auNomDe(lecteur, auteur));
  const siens = new Map(documentsDe(f).map((d) => [d.id, d.nom]));
  for (const d of documents) noms.set(d, siens.get(d) ?? null);
  return noms;
}

export async function texteDuDocument(o: DocumentOuvert): Promise<{ texte: string; fichiers: string[] }> {
  return { texte: await lireLeTexte(o.acteur, o.f, o.id), fichiers: imagesDuDossier(o.f, o.parentId).map((n) => n.name) };
}

/** Un fichier du dossier du document, par son nom. */
export function fichierDuDocument(o: DocumentOuvert, nom: string) {
  return imagesDuDossier(o.f, o.parentId).find((n) => n.name === nom) ?? null;
}

/**
 * **Le projet d'un document publié** (0.32.15, lot 3) : si le document lié
 * est une racine, l'arbre de son projet, lu dans les Files de l'auteur —
 * les documents de son dossier et de ses sous-dossiers, et rien d'autre.
 * Nul pour un document d'une page.
 */
export async function projetDuDocument(o: DocumentOuvert, texteDeLaRacine: string): Promise<{ projet: Projet; documents: Map<string, Document> } | null> {
  if (!estUneRacine(texteDeLaRacine)) return null;
  const racine = documentsDe(o.f).find((d) => d.id === o.id);
  if (!racine) return null;
  const prefixe = racine.chemin ? `${racine.chemin}/` : '';
  const documents = new Map<string, Document>();
  for (const d of documentsDe(o.f)) {
    const complet = `${d.chemin ? `${d.chemin}/` : ''}${d.nom.replace(/\.md$/i, '')}`;
    if (d.id !== racine.id && complet.startsWith(prefixe)) documents.set(complet.slice(prefixe.length), d);
  }
  const textes = new Map<string, string>();
  const projet = await arbreDuProjet(texteDeLaRacine, {
    documents: async () => [...documents.keys()].map((c) => `${c}.md`),
    lire: async (chemin) => {
      const d = documents.get(chemin);
      if (!d) return null;
      const lu = textes.get(d.id) ?? (await lireLeTexte(o.acteur, o.f, d.id).catch(() => null));
      if (lu !== null) textes.set(d.id, lu);
      return lu;
    }
  });
  return { projet, documents };
}

/**
 * **Une page du projet**, ouverte comme un document : seulement si le
 * sommaire de la racine la nomme — le reste des Files de l'auteur ne passe
 * pas. Le chemin vide est la racine elle-même.
 */
export function laPageDuProjet(o: DocumentOuvert, p: { projet: Projet; documents: Map<string, Document> }, chemin: string): DocumentOuvert | null {
  if (!chemin) return o;
  if (!p.projet.ordre.some((x) => x.chemin === chemin && x.trouvee)) return null;
  const d = p.documents.get(chemin);
  return d ? { ...o, id: d.id, nom: d.nom, parentId: d.parentId } : null;
}

/**
 * **Ce qu'un PDF compose** (0.32.15, lot 4) : un document seul ; une racine
 * de projet, elle puis chaque page dans l'ordre que son YAML impose, un lien
 * de page lu comme son libellé. Le texte de la racine est celui qu'on donne
 * — l'éditeur compose ce qu'il a sous les yeux.
 */
export async function piecesAComposer(o: DocumentOuvert, texteDeLaRacine: string): Promise<{ pieces: PieceTypst[]; fichiers: Record<string, Buffer> }> {
  const p = await projetDuDocument(o, texteDeLaRacine);
  const pages = p ? p.projet.ordre.flatMap((x) => laPageDuProjet(o, p, x.chemin) ?? []) : [o];
  const titreDe = (cible: string) => (p ? (p.projet.ordre.find((x) => x.chemin === cibleDansLeProjet(p.projet, cible, ''))?.titre ?? null) : null);
  const pieces: PieceTypst[] = [];
  const fichiers: Record<string, Buffer> = {};
  for (const page of pages) {
    const texte = page === o ? texteDeLaRacine : await lireLeTexte(o.acteur, o.f, page.id);
    const lu = await piecesDuDocument(o.acteur, o.f, page.parentId, p ? liensDePageEnTexte(texte, titreDe) : texte);
    pieces.push(...(lu?.pieces ?? []));
    // Une image d'un autre dossier sous le même nom : la première l'emporte (limite connue).
    for (const [n, b] of Object.entries(lu?.fichiers ?? {})) fichiers[n] ??= b;
  }
  return { pieces, fichiers };
}

/**
 * **L'auteur, pour le Mur** (0.32.15, lot 5) : le Mur n'a pas d'acteur du
 * LMS ; celui-ci agit au nom de l'auteur d'un article, le temps de lire
 * son Contenu — ses Files, et rien d'autre. Aucun droit d'écran : il ne
 * sert qu'aux lectures de Contenu.
 */
export async function acteurAuNomDe(base: Acteur['base'], auteur: string): Promise<Acteur> {
  return acteurDe(base, null, auteur);
}

/**
 * Un acteur pour lire des Files : `creds` donnés — le compte des tâches,
 * pour les copies des articles (0.36.2) —, ou ceux de l'adresse, par un
 * jeton à son nom.
 */
export async function acteurDe(base: Acteur['base'], creds: Acteur['creds'] | null, adresse: string): Promise<Acteur> {
  const lus = creds ?? { serverUrl: stalwartInterne(), authHeader: `Bearer ${(await jetonAuNomDe(adresse, 'lms-documents')).jeton}`, username: adresse, hasSessionCookie: false, slot: 0, trusted: true };
  return {
    base,
    creds: lus,
    adresse,
    domaine: adresse.split('@')[1] ?? '',
    fuseau: '',
    anneeCourante: '',
    maintenant: '',
    tout: false,
    publier: false,
    administrer: false,
    cours: [],
    enseignes: [],
    espaces: [],
    lmsId: await (await import('@/lib/lms/publications')).dossierRacine(base, 'compte'),
    origine: '',
    cohortes: { membre: new Set(), animees: new Map() }
  };
}

/** **Le document lié d'un article**, et la page voulue d'un projet ; nul s'il n'est plus là, ou que le sommaire ne nomme pas la page. */
export async function documentDeLArticle(base: Acteur['base'], auteur: string, document: string, page: string) {
  const acteur = await acteurAuNomDe(base, auteur);
  const ouvert = await ouvrirLeDocument(acteur, auteur, document);
  if (!ouvert) return null;
  const racine = await texteDuDocument(ouvert);
  const p = await projetDuDocument(ouvert, racine.texte);
  const lue = p ? laPageDuProjet(ouvert, p, page) : page ? null : ouvert;
  if (!lue) return null;
  return { ouvert, racine, projet: p?.projet ?? null, page: lue, lu: lue === ouvert ? racine : await texteDuDocument(lue) };
}
