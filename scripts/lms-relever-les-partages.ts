/**
 * **Relever les partages du compte `lms`** (chantier 0.20.4, lot 2).
 *
 * *Fichiers* doit lire ce que le LMS permet, rien de plus. Pour chaque
 * publication, le partage réel de son dossier est comparé à celui que la
 * règle pose (`partageDe`) ; chaque pièce l'est au titulaire et à
 * l'écriture — ses lecteurs ne vivent que sur le dossier (0.20.1). Les autres
 * dossiers partagés sont nommés, avec leurs destinataires.
 *
 *   npx tsx scripts/lms-relever-les-partages.ts [--json]
 *   npx tsx scripts/lms-relever-les-partages.ts --reposer
 *       repose les écarts : le partage d'un dossier par la règle
 *       (`appliquerLePartage`), une pièce au titulaire et à l'écriture. À
 *       lancer quand le socle en ligne pose déjà la règle.
 *
 * Environnement : `SIS_DATABASE_URL`, `STALWART_URL`, `STALWART_USER`,
 * `STALWART_PASSWORD` — un compte qui lit tout le compte `lms` —, et
 * `DOMAINE` quand `STALWART_USER` n'est pas une adresse.
 */
import { inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { lmsPieces, lmsPublications } from '@/db/schema';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { lirePartages, modifier, tousLesNoeuds, type Droits, type Noeud } from '@/lib/lms/fichiers';
import { appliquerLePartage, dossierRacine, estVisible, partageDe, type Contexte } from '@/lib/lms/publications';

const { STALWART_URL, STALWART_USER, STALWART_PASSWORD } = process.env;
const DOMAINE = process.env.DOMAINE ?? STALWART_USER?.split('@')[1];
if (!process.env.SIS_DATABASE_URL || !STALWART_URL || !STALWART_USER || !STALWART_PASSWORD || !DOMAINE) {
  console.error('Il manque SIS_DATABASE_URL, STALWART_URL, STALWART_USER, STALWART_PASSWORD ou DOMAINE.');
  process.exit(1);
}

const creds: StalwartCredentials = {
  serverUrl: STALWART_URL.replace(/\/+$/, ''),
  authHeader: 'Basic ' + Buffer.from(`${STALWART_USER}:${STALWART_PASSWORD}`).toString('base64'),
  username: STALWART_USER,
  hasSessionCookie: false,
  slot: 0,
  trusted: true
};

const droitDe = (d: Droits) => (d.mayShare ? 'tout' : d.mayModifyContent ? 'écriture' : d.mayRead ? 'lecture' : 'aucun');

/** Les noms des principaux, pour qu'un relevé se lise. */
async function nomsDes(ids: string[]): Promise<Map<string, string>> {
  const noms = new Map<string, string>();
  const jmap = async (appels: unknown[]) =>
    (await fetch(`${creds.serverUrl}/jmap/`, {
      method: 'POST',
      headers: { authorization: creds.authHeader, 'content-type': 'application/json' },
      body: JSON.stringify({ using: ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:principals'], methodCalls: appels })
    }).then((x) => x.json())) as { methodResponses?: Array<[string, { list?: Array<{ id: string; name?: string; email?: string }> }, string]> };
  const session = await fetch(`${creds.serverUrl}/jmap/session`, { headers: { authorization: creds.authHeader } }).then((x) => x.json());
  const accountId = session.primaryAccounts?.['urn:ietf:params:jmap:principals'] ?? Object.keys(session.accounts ?? {})[0];
  for (let i = 0; i < ids.length; i += 200) {
    const r = await jmap([['Principal/get', { accountId, ids: ids.slice(i, i + 200), properties: ['name', 'email'] }, 'p']]);
    for (const p of r.methodResponses?.[0]?.[1]?.list ?? []) noms.set(p.id, p.email || p.name || p.id);
  }
  return noms;
}

async function partagesDe(lmsId: string, ids: string[]) {
  const tous = new Map<string, Record<string, Droits>>();
  for (let i = 0; i < ids.length; i += 200) {
    for (const [k, v] of await lirePartages(creds, lmsId, ids.slice(i, i + 200))) tous.set(k, v);
  }
  return tous;
}

function chemin(noeuds: Map<string, Noeud>, id: string): string {
  const parts: string[] = [];
  for (let n = noeuds.get(id); n; n = n.parentId ? noeuds.get(n.parentId) : undefined) parts.unshift(n.name);
  return parts.join('/');
}

async function principal() {
  const base = baseSis();
  const lmsId = await dossierRacine(base, 'compte');
  if (!lmsId) throw new Error('Le compte lms n’est pas préparé.');
  const ctx: Contexte = { base, creds, lmsId, domaine: DOMAINE as string, origine: '' };

  const liste = await tousLesNoeuds(creds, lmsId);
  const noeuds = new Map(liste.map((n) => [n.id, n]));
  const partages = await partagesDe(lmsId, liste.map((n) => n.id));
  const publications = await base.select().from(lmsPublications);
  const pieces = publications.length
    ? await base.select({ noeud: lmsPieces.noeud, publicationId: lmsPieces.publicationId }).from(lmsPieces).where(inArray(lmsPieces.publicationId, publications.map((p) => p.id)))
    : [];

  const vus = new Set<string>();
  const ecarts: Array<{ ou: string; publication?: string; trop: Array<[string, string]>; manque: Array<[string, string]> }> = [];
  // Ce que `--reposer` corrigerait : un dossier par la règle, une pièce par son seul titulaire et l'écriture.
  const dossiersAReposer: Array<{ id: string; visible: boolean }> = [];
  const piecesAReposer: Record<string, { shareWith: Record<string, Droits> }> = {};

  for (const pub of publications) {
    if (!pub.dossier) continue;
    vus.add(pub.dossier);
    const { shareWith: attendu } = await partageDe(ctx, pub, estVisible(pub));
    const reel = partages.get(pub.dossier) ?? {};
    const trop = Object.entries(reel).filter(([p, d]) => !attendu[p] || droitDe(attendu[p]) !== droitDe(d)).map(([p, d]) => [p, droitDe(d)] as [string, string]);
    const manque = Object.entries(attendu).filter(([p]) => !reel[p]).map(([p, d]) => [p, droitDe(d)] as [string, string]);
    if (trop.length || manque.length) {
      ecarts.push({ ou: chemin(noeuds, pub.dossier), publication: pub.titre, trop, manque });
      dossiersAReposer.push({ id: pub.id, visible: estVisible(pub) });
    }

    // Une pièce : le titulaire et l'écriture, jamais un lecteur.
    const ecrivent = new Set(Object.entries(attendu).filter(([, d]) => d.mayModifyContent).map(([p]) => p));
    for (const piece of pieces.filter((x) => x.publicationId === pub.id)) {
      vus.add(piece.noeud);
      const sien = partages.get(piece.noeud) ?? {};
      const lecteurs = Object.entries(sien).filter(([p, d]) => d.mayRead && !ecrivent.has(p)).map(([p, d]) => [p, droitDe(d)] as [string, string]);
      if (lecteurs.length) {
        ecarts.push({ ou: chemin(noeuds, piece.noeud), publication: pub.titre, trop: lecteurs, manque: [] });
        piecesAReposer[piece.noeud] = { shareWith: Object.fromEntries(Object.entries(attendu).filter(([, d]) => d.mayModifyContent)) };
      }
    }
  }

  // Les autres nœuds qui portent un partage propre : nommés, pour qu'on les juge.
  const autres = liste
    .filter((n) => !vus.has(n.id) && Object.keys(partages.get(n.id) ?? {}).length > 0)
    .map((n) => ({ ou: chemin(noeuds, n.id), destinataires: Object.entries(partages.get(n.id) ?? {}).map(([p, d]) => [p, droitDe(d)] as [string, string]) }));

  const ids = [...new Set([...ecarts.flatMap((e) => [...e.trop, ...e.manque].map(([p]) => p)), ...autres.flatMap((a) => a.destinataires.map(([p]) => p))])];
  const noms = await nomsDes(ids);
  const nomme = (l: Array<[string, string]>) => l.map(([p, d]) => `${noms.get(p) ?? p} (${d})`).join(', ');

  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ noeuds: liste.length, publications: publications.length, ecarts, autres }, null, 1));
    return;
  }
  console.log(`Compte lms : ${liste.length} nœuds, ${publications.length} publications, ${pieces.length} pièces.`);
  console.log(`\nÉcarts à la règle : ${ecarts.length}`);
  for (const e of ecarts) {
    console.log(`  ${e.ou}`);
    if (e.trop.length) console.log(`    en trop   : ${nomme(e.trop)}`);
    if (e.manque.length) console.log(`    manquants : ${nomme(e.manque)}`);
  }
  console.log(`\nAutres dossiers partagés : ${autres.length}`);
  for (const a of autres) console.log(`  ${a.ou} — ${nomme(a.destinataires)}`);

  if (!process.argv.includes('--reposer')) return;
  for (const d of dossiersAReposer) await appliquerLePartage(ctx, d.id, d.visible);
  if (Object.keys(piecesAReposer).length) await modifier(creds, lmsId, piecesAReposer);
  console.log(`\nReposés : ${dossiersAReposer.length} dossier(s), ${Object.keys(piecesAReposer).length} pièce(s).`);
}

principal().then(
  () => process.exit(0),
  (erreur) => {
    console.error(erreur);
    process.exit(1);
  }
);
