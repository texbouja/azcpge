import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { BORNES_PAR_DEFAUT, lireTousLesNoeuds, type Bornes } from '@/lib/files/tous-les-noeuds';
import { logger } from '@/lib/logger';

/**
 * **Les fichiers du LMS, dans le compte de ressource `lms`** (plan 0.20, § 8).
 *
 * Chaque appel se fait **au nom de qui agit** : ses droits sont ceux que
 * Stalwart lui reconnaît sur le nœud, et c'est Stalwart qui refuse. Le LMS
 * ne décide rien que le serveur de fichiers ne tiendrait pas de lui-même —
 * une pièce qu'un élève ne peut pas lire n'apparaît pas, quoi que dise la
 * base.
 */
export const COMPTE_LMS = 'lms';

const USING = ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:filenode'];

export interface Droits {
  mayRead: boolean;
  mayAddChildren: boolean;
  mayRename: boolean;
  mayDelete: boolean;
  mayModifyContent: boolean;
  mayShare: boolean;
}

const AUCUN: Droits = {
  mayRead: false,
  mayAddChildren: false,
  mayRename: false,
  mayDelete: false,
  mayModifyContent: false,
  mayShare: false
};

export const LECTURE: Droits = { ...AUCUN, mayRead: true };
/** L'écriture d'un collègue désigné : tout, sauf repartager. */
export const ECRITURE: Droits = { ...AUCUN, mayRead: true, mayAddChildren: true, mayRename: true, mayDelete: true, mayModifyContent: true };
/** Le propriétaire d'un dossier : tout. */
export const TOUT: Droits = { ...ECRITURE, mayShare: true };

export interface Noeud {
  id: string;
  name: string;
  parentId: string | null;
  blobId?: string | null;
  type?: string | null;
  size?: number | null;
  /** La dernière modification, telle que Stalwart la date (0.13.3). */
  modified?: string | null;
}

export class FichiersRefuses extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
    this.name = 'FichiersRefuses';
  }
}

type Reponse = [string, Record<string, unknown>, string];

async function appel(creds: StalwartCredentials, calls: Array<[string, Record<string, unknown>, string]>) {
  return (await serverStalwartJmap(creds, calls, USING)) as unknown as Reponse[];
}

/**
 * L'identifiant du compte `lms` tel que la session de ce compte le voit — ou
 * rien : un élève à qui rien n'a encore été publié ne le voit pas.
 */
export async function compteLms(creds: StalwartCredentials, domaine: string): Promise<string | null> {
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const nom = `${COMPTE_LMS}@${domaine}`.toLowerCase();
  for (const [id, compte] of Object.entries(session?.accounts ?? {})) {
    if (String((compte as { name?: string }).name ?? '').toLowerCase() === nom) return id;
  }
  return null;
}

/** Les nœuds demandés que ce compte peut lire ; les autres manquent. */
export async function lireNoeuds(creds: StalwartCredentials, accountId: string, ids: string[]): Promise<Noeud[]> {
  if (ids.length === 0) return [];
  const [r] = await appel(creds, [
    ['FileNode/get', { accountId, ids, properties: ['name', 'parentId', 'blobId', 'type', 'size'] }, 'g']
  ]);
  return ((r[1].list as Noeud[] | undefined) ?? []).map((n) => ({ ...n, parentId: n.parentId ?? null }));
}

/**
 * **Un dossier et tout ce qu'il contient** (0.36.2) — `FileNode/query` par
 * `ancestorId`, que Stalwart v0.16.24 tient (`crates/jmap/src/file/query.rs`) :
 * un appel, sans parcourir le compte. Le dossier lui-même en tête, sans parent.
 */
export async function sousArbre(creds: StalwartCredentials, accountId: string, racine: string): Promise<Noeud[]> {
  const [q, g, d] = await appel(creds, [
    ['FileNode/query', { accountId, filter: { ancestorId: racine }, limit: 5000 }, 'q'],
    ['FileNode/get', { accountId, '#ids': { resultOf: 'q', name: 'FileNode/query', path: '/ids' }, properties: ['name', 'parentId', 'blobId', 'type', 'size', 'modified'] }, 'g'],
    ['FileNode/get', { accountId, ids: [racine], properties: ['name', 'parentId'] }, 'd']
  ]);
  if (q?.[0] !== 'FileNode/query') throw new FichiersRefuses(String(q?.[1]?.description ?? 'Lecture refusée.'), String(q?.[1]?.type ?? 'refus'));
  const tete = ((d?.[1]?.list as Noeud[] | undefined) ?? [])[0];
  if (!tete) return [];
  const dedans = ((g?.[1]?.list as Noeud[] | undefined) ?? []).filter((n) => n.id !== racine).map((n) => ({ ...n, parentId: n.parentId ?? null }));
  return [{ ...tete, id: racine, parentId: null }, ...dedans];
}

/**
 * Les bornes du serveur (`maxObjectsInGet`, `maxCallsInRequest`), lues une
 * fois dans la session : elles sont celles de Stalwart, non d'un compte.
 */
let bornesLues: Bornes | null = null;
async function bornesDuServeur(creds: StalwartCredentials): Promise<Bornes> {
  if (bornesLues) return bornesLues;
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted }).catch(() => null);
  const core = (session?.capabilities?.['urn:ietf:params:jmap:core'] ?? {}) as Partial<Bornes>;
  if (!session) return BORNES_PAR_DEFAUT;
  bornesLues = {
    maxObjectsInGet: Number(core.maxObjectsInGet) || BORNES_PAR_DEFAUT.maxObjectsInGet,
    maxCallsInRequest: Number(core.maxCallsInRequest) || BORNES_PAR_DEFAUT.maxCallsInRequest
  };
  return bornesLues;
}

/**
 * **Tous les nœuds que ce compte peut lire** — dans `lms`, ou dans un compte
 * personnel —, au-delà des 500 que Stalwart rend d'une lecture (0.41, lot 5).
 * Une liste qui ne se complète pas rend ce qu'elle a lu, et se consigne.
 */
export async function tousLesNoeuds(creds: StalwartCredentials, accountId: string): Promise<Noeud[]> {
  const { noeuds, incomplete } = await lireTousLesNoeuds<Noeud>(
    (appels) => appel(creds, appels),
    accountId,
    ['name', 'parentId', 'blobId', 'type', 'size', 'modified'],
    await bornesDuServeur(creds)
  );
  if (incomplete) logger.warn('Fichiers : la liste d’un compte est incomplète', { compte: accountId, noeuds: incomplete.noeuds, error: incomplete.message });
  return noeuds;
}

/** Un nœud et son partage propre. */
export interface NoeudPartage extends Noeud {
  shareWith?: Record<string, Droits> | null;
}

/** **Tous les nœuds d'un compte, avec leur partage propre** (0.42, lot 5) : de quoi relever les partages d'un seul appel. */
export async function noeudsEtPartages(creds: StalwartCredentials, accountId: string): Promise<{ noeuds: NoeudPartage[]; incomplete: boolean }> {
  const { noeuds, incomplete } = await lireTousLesNoeuds<NoeudPartage>(
    (appels) => appel(creds, appels),
    accountId,
    ['name', 'parentId', 'blobId', 'shareWith'],
    await bornesDuServeur(creds)
  );
  return { noeuds, incomplete: !!incomplete };
}

/**
 * **Les nœuds que Stalwart déclare absents** (0.42, lot 9) — sa réponse
 * `notFound`, et rien d'autre : une réponse d'erreur, ou qui ne dit pas
 * l'absence, lève. Ce qui retire sur une absence ne doit jamais prendre une
 * panne pour une suppression.
 */
export async function absents(creds: StalwartCredentials, accountId: string, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const [r] = await appel(creds, [['FileNode/get', { accountId, ids, properties: ['name'] }, 'g']]);
  if (r?.[0] !== 'FileNode/get' || !Array.isArray(r[1].notFound)) throw new Error(String(r?.[1]?.type ?? 'FileNode/get sans réponse'));
  return r[1].notFound as string[];
}

/** Le partage propre de quelques nœuds. */
export async function lirePartages(
  creds: StalwartCredentials,
  accountId: string,
  ids: string[]
): Promise<Map<string, Record<string, Droits>>> {
  if (ids.length === 0) return new Map();
  const [r] = await appel(creds, [['FileNode/get', { accountId, ids, properties: ['shareWith'] }, 'g']]);
  const list = (r[1].list as Array<{ id: string; shareWith?: Record<string, Droits> | null }> | undefined) ?? [];
  return new Map(list.map((n) => [n.id, n.shareWith ?? {}]));
}

/**
 * **Un nom que le Drive accepte** (0.22.9, 6 oct.) — Stalwart refuse un nom
 * qui porte `*`, `?`, `:` (« Name contains a forbidden character », vérifié
 * sur la version posée) : la classe « MP* » faisait échouer tout dépôt de son
 * colleur. Les caractères interdits des systèmes de fichiers courants
 * deviennent un tiret ; le nom montré à l'écran, lui, vit en base.
 */
export function nomPourLeDrive(nom: string): string {
  // eslint-disable-next-line no-control-regex -- les caractères de contrôle sont interdits aussi
  return nom.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').trim() || 'sans nom';
}

interface Creation {
  name: string;
  parentId: string | null;
  blobId?: string;
  type?: string;
  shareWith?: Record<string, Droits>;
}

/** Crée des nœuds d'un seul appel ; rend leurs identifiants dans l'ordre. */
export async function creer(creds: StalwartCredentials, accountId: string, noeuds: Creation[]): Promise<string[]> {
  if (noeuds.length === 0) return [];
  const create = Object.fromEntries(
    noeuds.map((n, i) => {
      const o: Record<string, unknown> = { name: nomPourLeDrive(n.name), parentId: n.parentId };
      if (n.blobId) {
        o.blobId = n.blobId;
        // Un type trop long est refusé : le socle fait de même dans Files.
        o.type = n.type && n.type.length <= 30 ? n.type : 'application/octet-stream';
      }
      if (n.shareWith) o.shareWith = n.shareWith;
      return [`n${i}`, o];
    })
  );
  const [r] = await appel(creds, [['FileNode/set', { accountId, create }, 's']]);
  const cree = (r[1].created ?? {}) as Record<string, { id: string }>;
  const refus = Object.values((r[1].notCreated ?? {}) as Record<string, { type?: string; description?: string }>)[0];
  if (refus) throw new FichiersRefuses(refus.description ?? 'Création refusée.', refus.type ?? 'refus');
  return noeuds.map((_, i) => cree[`n${i}`].id);
}

/** Met à jour des nœuds — partage, nom, parent. */
export async function modifier(
  creds: StalwartCredentials,
  accountId: string,
  update: Record<string, { shareWith?: Record<string, Droits> | null; name?: string; parentId?: string }>
): Promise<void> {
  if (Object.keys(update).length === 0) return;
  for (const u of Object.values(update)) if (u.name !== undefined) u.name = nomPourLeDrive(u.name);
  const [r] = await appel(creds, [['FileNode/set', { accountId, update }, 's']]);
  const refus = Object.values((r[1].notUpdated ?? {}) as Record<string, { type?: string; description?: string }>)[0];
  if (refus) throw new FichiersRefuses(refus.description ?? 'Modification refusée.', refus.type ?? 'refus');
}

/**
 * Supprime des nœuds, et ce qu'ils contiennent. Un nœud déjà absent
 * (`notFound`) est tenu pour supprimé ; tout autre refus remonte.
 */
export async function supprimer(creds: StalwartCredentials, accountId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const [r] = await appel(creds, [
    ['FileNode/set', { accountId, destroy: ids, onDestroyRemoveChildren: true }, 's']
  ]);
  const refus = Object.values((r[1].notDestroyed ?? {}) as Record<string, { type?: string; description?: string }>).find(
    (e) => e.type !== 'notFound'
  );
  if (refus) throw new FichiersRefuses(refus.description ?? 'Suppression refusée.', refus.type ?? 'refus');
}

/**
 * **Le dossier enfant d'un nom donné**, créé s'il manque — les catégories et
 * les matières sous le dossier d'un professeur.
 */
export async function dossierEnfant(
  creds: StalwartCredentials,
  accountId: string,
  noeuds: Noeud[],
  parentId: string,
  voulu: string
): Promise<string> {
  // Cherché sous le nom que le Drive garde : `MP*` y est `MP-`.
  const nom = nomPourLeDrive(voulu);
  const present = noeuds.find((n) => n.parentId === parentId && n.name === nom && !n.blobId);
  if (present) return present.id;
  const [id] = await creer(creds, accountId, [{ name: nom, parentId }]);
  noeuds.push({ id, name: nom, parentId });
  return id;
}

/** Un nom libre parmi des frères : `DS 1`, puis `DS 1 (2)`… */
export function nomLibre(noeuds: Noeud[], parentId: string, voulu: string): string {
  const pris = new Set(noeuds.filter((n) => n.parentId === parentId).map((n) => n.name));
  const base = voulu.trim() ? nomPourLeDrive(voulu) : 'publication';
  if (!pris.has(base)) return base;
  // Le numéro avant l'extension : `Cours (2).md`, non `Cours.md (2)` — un document resterait un `.md`.
  const [, tete, extension] = /^(.+?)(\.[A-Za-z][A-Za-z0-9]{0,7})$/.exec(base) ?? [null, base, ''];
  for (let i = 2; ; i++) if (!pris.has(`${tete} (${i})${extension}`)) return `${tete} (${i})${extension}`;
}
