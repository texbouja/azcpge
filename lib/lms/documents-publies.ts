import { asc, eq, inArray } from 'drizzle-orm';
import { lmsDocumentsPublies } from '@/db/schema';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne } from '@/lib/identite/mode';
import type { Acteur } from '@/lib/lms/acces';
import { ContenuRefuse, documentsDe, imagesDuDossier, leDocument, lesFiles, lireLeTexte, type Files } from '@/lib/lms/contenu';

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
