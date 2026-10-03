import { and, eq, isNotNull } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { lmsPieces, lmsPublications, personnes, quotasMesures } from '@/db/schema';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import { compteLms, tousLesNoeuds, type Noeud } from '@/lib/lms/fichiers';
import { cleDuProfesseur, dossierRacine } from '@/lib/lms/publications';
import { lireQuotasDuSocle, plafondDe } from '@/lib/sis/plafonds';
import { tracer } from '@/lib/sis/trace';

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
  /** Son statut au SIS ; nul : hors du SIS. */
  statut: string | null;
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
  return { files, lms, utilise: files + lms, quota: plafondDe(personne?.statut, quotas), statut: personne?.statut ?? null };
}

// ---------------------------------------------------------------- le refus

/** Le dépôt de trop (lot 3) : la place prise, la place permise, ce qui était demandé. */
export class QuotaDepasse extends Error {
  constructor(
    readonly utilise: number,
    readonly quota: number,
    readonly demande: number
  ) {
    super('quota_depasse');
    this.name = 'QuotaDepasse';
  }
  get detail() {
    return { error: 'quota_depasse', utilise: this.utilise, quota: this.quota, demande: this.demande };
  }
}

/** Le dépôt de `ajout` octets ferait-il dépasser ? Un retrait (négatif) ne dépasse jamais. Pur. */
export function depasse(c: Pick<Consommation, 'utilise' | 'quota'>, ajout: number): boolean {
  return c.quota !== null && ajout > 0 && c.utilise + ajout > c.quota;
}

/**
 * La taille de blobs déposés, lue chez Stalwart (`Blob/get`, RFC 9404) — un
 * client ne la déclare pas. Un blob se cherche dans chacun des `comptes`, dans
 * l'ordre : le dépôt de qui agit, puis celui où le fichier va. Introuvable : 0,
 * et Stalwart refusera lui-même le fichier.
 */
export async function tailleDesBlobs(creds: StalwartCredentials, blobIds: string[], comptes: string[]): Promise<number> {
  let restants = [...new Set(blobIds)];
  let total = 0;
  for (const accountId of new Set(comptes)) {
    if (!restants.length) break;
    const r = (await serverStalwartJmap(
      creds,
      [['Blob/get', { accountId, ids: restants, properties: ['size'] }, 'b']],
      ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:blob']
    )) as unknown as Array<[string, { list?: Array<{ id: string; size?: number }> }, string]>;
    const trouves = r[0]?.[1]?.list ?? [];
    total += trouves.reduce((s, b) => s + (b.size ?? 0), 0);
    const vus = new Set(trouves.map((b) => b.id));
    restants = restants.filter((id) => !vus.has(id));
  }
  return total;
}

/** Le compte personnel de qui agit — où son navigateur dépose ses blobs. */
export async function comptePersonnel(creds: StalwartCredentials): Promise<string | null> {
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  return session?.primaryAccounts?.['urn:ietf:params:jmap:filenode'] ?? session?.primaryAccounts?.['urn:ietf:params:jmap:core'] ?? null;
}

/**
 * **Exige la place d'un dépôt**, par la porte nommée : mesure, compare, et
 * refuse (`QuotaDepasse`) ce qui ferait dépasser. Le refus se trace : le
 * module des plafonds dit qui a été refusé (lot 5).
 */
export async function exigerLaPlace(creds: StalwartCredentials, base: Base, ajout: number, porte: string): Promise<void> {
  if (ajout <= 0) return;
  const c = await mesurerLeQuota(creds, base);
  if (!depasse(c, ajout)) return;
  await tracer({
    sujet: creds.username.trim().toLowerCase(),
    role: c.statut ?? 'inconnu',
    genre: 'refus',
    objet: 'quota',
    objetId: porte,
    detail: `${c.utilise} + ${ajout} > ${c.quota}`
  });
  throw new QuotaDepasse(c.utilise, c.quota as number, ajout);
}

/**
 * **La place de pièces du LMS**, toutes ensemble : une publication qui
 * dépasserait est refusée entière, avant que rien ne soit créé. Les blobs
 * sont dans le compte de qui dépose (le navigateur y téléverse).
 */
export async function exigerLaPlaceDesPieces(creds: StalwartCredentials, base: Base, blobIds: string[], lmsId: string): Promise<void> {
  if (!blobIds.length) return;
  const personnel = await comptePersonnel(creds);
  const ajout = await tailleDesBlobs(creds, blobIds, [personnel, lmsId].filter((c): c is string => !!c));
  await exigerLaPlace(creds, base, ajout, 'lms');
}
