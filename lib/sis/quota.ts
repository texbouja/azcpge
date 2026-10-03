import { and, eq, isNotNull } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { lmsPieces, lmsPublications, personnes, quotasMesures } from '@/db/schema';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import { compteLms, tousLesNoeuds, type Noeud } from '@/lib/lms/fichiers';
import { cleDuProfesseur, dossierRacine } from '@/lib/lms/publications';
import { lireQuotasDuSocle, plafondDe } from '@/lib/sis/plafonds';

type Base = ReturnType<typeof baseSis>;

/**
 * **Le quota du socle** (chantier 0.10.4, lot 2) — ce qu'une personne a
 * déposé par l'application, hors courrier :
 *
 *   files   ses fichiers, dans son propre compte
 *   lms     ses pièces dans le Drive du centre : le dossier
 *           `professeurs/<adresse>/` entier, et les pièces des publications
 *           d'espace dont elle est l'auteur
 *
 * La mesure se fait **au nom de la personne** : elle seule lit ses fichiers.
 * D'où la dernière mesure gardée en base, pour qui doit voir celle des autres.
 */
export interface Consommation {
  files: number;
  lms: number;
  /** `files + lms`. */
  utilise: number;
  /** Le quota de son statut ; nul : aucun (le staff). */
  quota: number | null;
}

const taille = (n: Noeud) => (n.blobId ? (n.size ?? 0) : 0);

/** La taille de tous les fichiers. Pur. */
export function tailleDe(noeuds: Noeud[]): number {
  return noeuds.reduce((s, n) => s + taille(n), 0);
}

/**
 * La taille des fichiers sous `racine` (aucune : nulle part), plus celle des
 * nœuds de `enPlus` qui n'y sont pas. Pur.
 */
export function tailleSous(noeuds: Noeud[], racine: string | null, enPlus: string[] = []): number {
  const enfants = new Map<string, Noeud[]>();
  for (const n of noeuds) if (n.parentId) enfants.set(n.parentId, [...(enfants.get(n.parentId) ?? []), n]);
  const vus = new Set<string>();
  const pile = noeuds.filter((n) => n.id === racine || enPlus.includes(n.id));
  let s = 0;
  while (pile.length) {
    const n = pile.pop() as Noeud;
    if (vus.has(n.id)) continue;
    vus.add(n.id);
    s += taille(n);
    pile.push(...(enfants.get(n.id) ?? []));
  }
  return s;
}

async function fichiersPersonnels(creds: StalwartCredentials): Promise<number> {
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const accountId = session?.primaryAccounts?.['urn:ietf:params:jmap:filenode'];
  if (!accountId) return 0;
  const r = (await serverStalwartJmap(
    creds,
    [['FileNode/get', { accountId, ids: null, properties: ['blobId', 'size'] }, 'g']],
    ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:filenode']
  )) as unknown as Array<[string, { list?: Noeud[] }, string]>;
  return tailleDe(r[0]?.[1]?.list ?? []);
}

async function piecesDuLms(creds: StalwartCredentials, base: Base, adresse: string): Promise<number> {
  const racine = await dossierRacine(base, cleDuProfesseur(adresse));
  const espaces = await base
    .select({ noeud: lmsPieces.noeud })
    .from(lmsPieces)
    .innerJoin(lmsPublications, eq(lmsPublications.id, lmsPieces.publicationId))
    .where(and(eq(lmsPublications.auteur, adresse), isNotNull(lmsPublications.espace)));
  if (!racine && !espaces.length) return 0;
  const lmsId = await compteLms(creds, adresse.split('@')[1] ?? '');
  if (!lmsId) return 0;
  const noeuds = await tousLesNoeuds(creds, lmsId);
  return tailleSous(noeuds, racine, espaces.map((e) => e.noeud));
}

/** Mesure la place prise par la personne dont on tient les credentials, et la garde. */
export async function mesurerLeQuota(creds: StalwartCredentials, base: Base): Promise<Consommation> {
  const adresse = creds.username.trim().toLowerCase();
  const [[personne], quotas, files, lms] = await Promise.all([
    base.select({ statut: personnes.statut }).from(personnes).where(eq(personnes.email, adresse)).limit(1),
    lireQuotasDuSocle(base),
    fichiersPersonnels(creds),
    piecesDuLms(creds, base, adresse)
  ]);
  await base
    .insert(quotasMesures)
    .values({ adresse, files, lms, mesureeLe: new Date() })
    .onConflictDoUpdate({ target: quotasMesures.adresse, set: { files, lms, mesureeLe: new Date() } });
  return { files, lms, utilise: files + lms, quota: plafondDe(personne?.statut, quotas) };
}
