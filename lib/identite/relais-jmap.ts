/**
 * **Le relais JMAP du socle** (chantier 0.15) : le navigateur ne parle qu'au
 * socle, et le socle à Stalwart par le réseau des conteneurs.
 *
 * Aucune requête du navigateur ne dépend plus des réglages HTTP de Stalwart —
 * la v0.16.24 ferme une connexion inactive au bout de 30 s sans l'annoncer,
 * et les navigateurs qui revenaient n'entraient plus (journal de 0.15). Même
 * origine, donc ni CORS ni requête préalable.
 *
 * Le jeton : celui que porte la requête (le client JMAP le tient et le
 * renouvelle), sinon un jeton frais signé depuis la session — une image que
 * le navigateur charge seul n'envoie pas d'en-tête.
 */
import { NextRequest, NextResponse } from 'next/server';
import { estUnJetonVoirComme, jetonPourStalwart } from '@/lib/identite/jeton';
import { identiteDuSocle, stalwartInterne, urlDuSocle } from '@/lib/identite/mode';
import { PERMISSIONS_SYS } from '@/lib/identite/permissions-sys';
import { refusDesFichiers } from '@/lib/sis/quota-portes';
import { logger } from '@/lib/logger';

const ENTETES_TRANSMIS = ['content-type', 'accept', 'accept-language', 'if-none-match', 'range', 'last-event-id', 'cache-control'];
const ENTETES_RENDUS = ['content-type', 'content-disposition', 'content-length', 'cache-control', 'etag', 'last-modified', 'content-range', 'accept-ranges'];

/**
 * Les URL de la session, rebasées sur l'adresse publique du socle — gabarits `{…}` intacts.
 *
 * **Sans barre finale** (0.42.2) : Stalwart annonce `/jmap/`, que Next
 * redirige (`308`) vers `/jmap` — un aller-retour de plus à chaque appel du
 * navigateur, mesuré : 79 appels, 158 requêtes pour ouvrir *Partagés avec
 * moi*. Le relais reçoit et transmet `/jmap` depuis toujours, après le détour.
 */
export function rebaserLaSession(session: Record<string, unknown>): Record<string, unknown> {
  const origine = urlDuSocle();
  const rebaser = (v: unknown) => (typeof v === 'string' ? v.replace(/^https?:\/\/[^/]+/i, origine).replace(/\/(?=\?|$)/, '') : v);
  for (const cle of ['apiUrl', 'downloadUrl', 'uploadUrl', 'eventSourceUrl']) session[cle] = rebaser(session[cle]);
  // Le WebSocket de Stalwart ne passe pas par le relais : on ne l'annonce pas.
  const capacites = session.capabilities as Record<string, unknown> | undefined;
  if (capacites) delete capacites['urn:ietf:params:jmap:websocket'];
  return session;
}

/**
 * **Seuls les chemins de JMAP passent** : la session, l'API, le
 * téléchargement, le téléversement, le flux d'événements. Tout autre chemin
 * s'arrête ici — Stalwart bannit une adresse qui sonde (`.php`, `wp-`…),
 * et vue de lui, l'adresse du relais est celle de tout le centre (incident du
 * 12 sept., journal de 0.15). Le téléchargement porte un nom de fichier choisi
 * par l'expéditeur : celui-là, seule la liste blanche de Stalwart le couvre.
 */
// `/jmap` sans barre finale : Next la retire (308) avant que la route ne la voie.
const CHEMINS_JMAP = /^\/(?:\.well-known\/jmap|jmap(?:\/(?:session|download\/.+|upload\/[^/]+\/?|eventsource\/?)?)?)$/;

export function cheminJmap(chemin: string): boolean {
  return CHEMINS_JMAP.test(chemin) && !chemin.includes('..');
}

/**
 * **Les rôles ne s'écrivent pas par le relais** (plan § 6). Stalwart accorde
 * ses permissions par objet, non par champ : un `superStaff`, qui peut mettre
 * à jour un compte, pourrait réécrire la copie des rôles que le socle tient.
 * Le socle l'écrit seul, par ses propres appels, qui ne passent pas ici.
 */
export function ecritDesRoles(corps: unknown): boolean {
  const appels = (corps as { methodCalls?: unknown } | null)?.methodCalls;
  if (!Array.isArray(appels)) return false;
  return appels.some((appel) => {
    if (!Array.isArray(appel)) return false;
    const [methode, args] = appel as [unknown, Record<string, unknown> | undefined];
    if (typeof methode !== 'string') return false;
    if (/^x:Role\/(set|import)$/.test(methode)) return true;
    if (methode !== 'x:Account/set' || !args) return false;
    const objets = [...Object.values((args.create as Record<string, object>) ?? {}), ...Object.values((args.update as Record<string, object>) ?? {})];
    return objets.some((o) => o && Object.keys(o).some((cle) => cle === 'roles' || cle.startsWith('roles/')));
  });
}

/**
 * **Un mot de passe d'application n'administre pas** (lot 11, plan § 3). Il
 * ouvre le courrier à un client classique ; quoi que demande le navigateur, le
 * relais le crée sans aucune permission `sys*`. Rend le corps réécrit.
 */
export function bornerLesMotsDePasseDApplication(corps: unknown): unknown {
  const appels = (corps as { methodCalls?: unknown } | null)?.methodCalls;
  if (!Array.isArray(appels)) return corps;
  const retirees = Object.fromEntries(PERMISSIONS_SYS.map((p) => [p, true]));
  for (const appel of appels) {
    if (!Array.isArray(appel) || appel[0] !== 'x:AppPassword/set') continue;
    const args = appel[1] as { create?: Record<string, Record<string, unknown>>; update?: Record<string, Record<string, unknown>> } | undefined;
    for (const objet of Object.values(args?.create ?? {})) objet.permissions = { '@type': 'Disable', permissions: retirees };
    // Ses permissions ne se rouvrent pas après coup.
    for (const objet of Object.values(args?.update ?? {})) {
      for (const cle of Object.keys(objet)) if (cle === 'permissions' || cle.startsWith('permissions/')) delete objet[cle];
    }
  }
  return corps;
}

/**
 * **Le périmètre d'une session « voir comme »** (0.16, plan § 5.4) : ce que
 * le SIS et le LMS demandent au JMAP depuis le navigateur (relevé au lot 1),
 * et rien d'autre — ni courrier, ni boîtes, ni contacts, ni agendas, ni
 * fichiers à soi.
 */
export const METHODES_DE_LA_VUE = new Set(['Core/echo', 'Identity/get']);

/**
 * Un appel hors du périmètre : la réponse JMAP, une erreur `forbidden` par
 * méthode — l'application la reçoit comme un refus, pas comme une panne.
 * `null` si tout est permis. Pur.
 */
export function horsDeLaVue(corps: unknown): { methodResponses: unknown[]; sessionState: string } | null {
  const appels = (corps as { methodCalls?: unknown } | null)?.methodCalls;
  if (!Array.isArray(appels)) return null;
  const refuses = appels.filter((a) => !Array.isArray(a) || typeof a[0] !== 'string' || !METHODES_DE_LA_VUE.has(a[0]));
  if (!refuses.length) return null;
  return {
    methodResponses: appels.map((a) => ['error', { type: 'forbidden', description: 'voir_comme' }, Array.isArray(a) ? a[2] : '']),
    sessionState: '0'
  };
}

/** Une écriture de fichiers : le compte visé, et les blobs qui y deviennent des fichiers. */
export interface EcritureDeFichiers {
  accountId: string;
  blobIds: string[];
}

/**
 * **Les écritures de fichiers d'une requête** (0.10.4, lot 3) : chaque
 * `FileNode/set`, et les `blobId` qu'il pose — à la création comme à la mise
 * à jour : c'est ainsi qu'un contenu entre dans *Files*. Pur.
 */
export function ecrituresDeFichiers(corps: unknown): EcritureDeFichiers[] {
  const appels = (corps as { methodCalls?: unknown } | null)?.methodCalls;
  if (!Array.isArray(appels)) return [];
  const ecritures: EcritureDeFichiers[] = [];
  for (const appel of appels) {
    if (!Array.isArray(appel) || appel[0] !== 'FileNode/set') continue;
    const args = (appel[1] ?? {}) as { accountId?: unknown; create?: Record<string, unknown>; update?: Record<string, unknown> };
    const objets = [...Object.values(args.create ?? {}), ...Object.values(args.update ?? {})];
    const blobIds = objets.flatMap((o) => {
      const b = (o as { blobId?: unknown } | null)?.blobId;
      return typeof b === 'string' && b ? [b] : [];
    });
    ecritures.push({ accountId: typeof args.accountId === 'string' ? args.accountId : '', blobIds });
  }
  return ecritures;
}

/** Une requête refusée entière : une erreur par appel, que le client reçoit comme un refus. Pur. */
export function refusDeLaRequete(corps: unknown, erreur: Record<string, unknown>): { methodResponses: unknown[]; sessionState: string } {
  const appels = (corps as { methodCalls?: unknown } | null)?.methodCalls;
  return {
    methodResponses: (Array.isArray(appels) ? appels : []).map((a) => ['error', erreur, Array.isArray(a) ? a[2] : '']),
    sessionState: '0'
  };
}

/** Relaie une requête du navigateur vers `chemin` chez Stalwart (`/jmap/…`, `/.well-known/jmap`). */
export async function relayer(request: NextRequest, chemin: string): Promise<Response> {
  if (!identiteDuSocle() || !cheminJmap(chemin)) return new NextResponse(null, { status: 404 });

  let autorisation = request.headers.get('authorization');
  // **Voir comme** (0.16) : le navigateur ne tient qu'un jeton opaque ; le vrai
  // se signe ici, et le périmètre se tient ici. Pas de flux d'événements.
  const vue = estUnJetonVoirComme(autorisation);
  if (vue) {
    if (chemin.startsWith('/jmap/eventsource')) return new NextResponse(null, { status: 403 });
    const jeton = await jetonPourStalwart(request.headers);
    if (!jeton?.regarde) return NextResponse.json({ type: 'about:blank', status: 401, title: 'Unauthorized' }, { status: 401 });
    autorisation = `Bearer ${jeton.jeton}`;
  } else if (!autorisation?.startsWith('Bearer ')) {
    const jeton = await jetonPourStalwart(request.headers);
    if (!jeton) return NextResponse.json({ type: 'about:blank', status: 401, title: 'Unauthorized' }, { status: 401 });
    autorisation = `Bearer ${jeton.jeton}`;
  }

  const entetes = new Headers({ authorization: autorisation });
  // **Qui se connecte vraiment** : l'adresse que nginx a posée (`X-Real-IP`),
  // remise à Stalwart, qui bannit par elle (`Http.useXForwarded`, éprouvé sur
  // v0.16.24). Posée ici, jamais recopiée du client : il ne choisit pas la sienne.
  const client = request.headers.get('x-real-ip');
  if (client) entetes.set('x-forwarded-for', client);
  for (const nom of ENTETES_TRANSMIS) {
    const valeur = request.headers.get(nom);
    if (valeur) entetes.set(nom, valeur);
  }

  const cible = `${stalwartInterne()}${chemin}${request.nextUrl.search}`;
  const avecCorps = request.method !== 'GET' && request.method !== 'HEAD';

  // L'API se lit avant de partir : un appel qui écrit des rôles s'arrête ici.
  // Le téléversement, lui, passe en flux, sans être lu.
  let corps: BodyInit | null = avecCorps ? request.body : null;
  if (avecCorps && (chemin === '/jmap' || chemin === '/jmap/')) {
    const texte = await request.text();
    let lu: unknown = null;
    try {
      lu = JSON.parse(texte);
    } catch {
      /* Stalwart dira lui-même que la requête est mal formée */
    }
    if (vue) {
      const refus = horsDeLaVue(lu);
      if (refus) return NextResponse.json(refus);
    }
    if (ecritDesRoles(lu)) {
      return NextResponse.json({ type: 'urn:ietf:params:jmap:error:forbidden', status: 403, detail: 'roles_tenus_par_le_socle' }, { status: 403 });
    }
    // Le quota du socle, et l'élève hors du Drive du centre (0.10.4, lot 3).
    const fichiers = ecrituresDeFichiers(lu);
    if (fichiers.length) {
      const erreur = await refusDesFichiers(request, fichiers).catch((e: unknown) => {
        logger.error('Relais : le quota n’a pas pu se mesurer', { error: e instanceof Error ? e.message : 'inconnu' });
        return { type: 'serverFail', description: 'quota_non_mesure' };
      });
      if (erreur) return NextResponse.json(refusDeLaRequete(lu, erreur));
    }
    corps = lu ? JSON.stringify(bornerLesMotsDePasseDApplication(lu)) : texte;
  }
  const reponse = await fetch(cible, {
    method: request.method,
    headers: entetes,
    body: corps ?? undefined,
    redirect: 'manual',
    // Le corps d'un téléversement passe en flux, sans être tamponné.
    ...(corps instanceof ReadableStream ? { duplex: 'half' } : {}),
  } as RequestInit);

  // La découverte redirige vers /jmap/session : on la suit ici, pas le navigateur.
  if (reponse.status >= 300 && reponse.status < 400) {
    const lieu = reponse.headers.get('location') ?? '';
    const suite = new URL(lieu, `${stalwartInterne()}/`);
    return relayer(new NextRequest(new URL(`${suite.pathname}${suite.search}`, request.url), { headers: request.headers }), suite.pathname);
  }

  const estLaSession = chemin === '/jmap/session' || chemin === '/.well-known/jmap';
  if (estLaSession && reponse.ok) {
    return NextResponse.json(rebaserLaSession(await reponse.json()), { status: reponse.status, headers: { 'cache-control': 'no-store' } });
  }

  const rendus = new Headers();
  for (const nom of ENTETES_RENDUS) {
    const valeur = reponse.headers.get(nom);
    if (valeur) rendus.set(nom, valeur);
  }
  // Un flux d'événements ne se tamponne pas en route.
  if (rendus.get('content-type')?.startsWith('text/event-stream')) rendus.set('x-accel-buffering', 'no');
  return new Response(reponse.body, { status: reponse.status, headers: rendus });
}
