import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { and, eq, inArray, isNull, or, isNotNull } from 'drizzle-orm';
import { baseSis, sisConfiguree } from '@/db/client';
import { lmsConversions, lmsPieces, lmsPublications } from '@/db/schema';
import { getSessionSecret } from '@/lib/auth/session-secret';
import { urlDuSocle } from '@/lib/identite/mode';
import { creer, lireNoeuds, lirePartages, nomLibre, sousArbre, type Noeud } from '@/lib/lms/fichiers';
import { dossierRacine } from '@/lib/lms/publications';
import { droitsDesTaches } from '@/lib/mur/droits-des-taches';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { jetonAuNomDe } from '@/lib/identite/jeton';
import { stalwartInterne } from '@/lib/identite/mode';
import { getWopiClientUrl } from '@/lib/wopi/discovery';
import { updateFileNodeBlob, uploadFileBlob } from '@/lib/wopi/files';
import { logger } from '@/lib/logger';
import { BUREAUTIQUE } from '@/lib/lms/bureautique';

/**
 * **La conversion des documents bureautiques publiés** (chantier 0.50.2) —
 * un Word, un PowerPoint, un Excel, un OpenDocument publié reçoit son PDF,
 * que la liseuse ouvre à tout lecteur. OnlyOffice convertit (le moteur de
 * l'éditeur : le rendu de l'original) ; le PDF se dépose à côté de
 * l'original, dans le dossier de la publication, rattaché à sa pièce.
 *
 * **Dès « Publier »** (`convertirLaPublication`), et un balayage toutes
 * les quinze minutes en filet : il rattrape les publications d'avant,
 * reconvertit un original modifié après coup (`sourceBlob`), et retente un
 * échec — trois fois.
 */
export { BUREAUTIQUE };

/** Le balayage, filet de sécurité : « Publier » convertit tout de suite. */
const PERIODE_MS = 15 * 60_000;
const PAR_TOUR = 10;
const ESSAIS = 3;
const VALIDITE_SOURCE_MS = 10 * 60_000;
const ATTENTE_MS = 2_000;
const DUREE_MAX_MS = 180_000;

const b64 = (v: Buffer | string) => Buffer.from(v).toString('base64url');

// ─── l'adresse signée de l'original, que lit OnlyOffice ─────────────────────

interface Source {
  compte: string;
  /** Au nom de qui lire : l'auteur, quand le dossier vit chez lui (0.42, lot 10.4) ; sinon le compte des tâches. */
  au?: string;
  blob: string;
  nom: string;
  type: string;
  jusqua: number;
}

const signature = (corps: string) => createHmac('sha256', getSessionSecret()).update(`lms-conversion:${corps}`).digest('base64url');

export function signerLaSource(s: Omit<Source, 'jusqua'>, maintenant = Date.now()): string {
  const corps = b64(JSON.stringify({ ...s, jusqua: maintenant + VALIDITE_SOURCE_MS }));
  return `${corps}.${signature(corps)}`;
}

/** La source qu'un jeton désigne, s'il est intact et valable ; sinon rien. */
export function lireLaSource(jeton: string, maintenant = Date.now()): Source | null {
  const [corps, sig] = jeton.split('.');
  if (!corps || !sig) return null;
  const attendue = Buffer.from(signature(corps));
  const recue = Buffer.from(sig);
  if (attendue.length !== recue.length || !timingSafeEqual(attendue, recue)) return null;
  try {
    const s = JSON.parse(Buffer.from(corps, 'base64url').toString('utf8')) as Source;
    return s.jusqua > maintenant ? s : null;
  } catch {
    return null;
  }
}

// ─── l'appel à OnlyOffice ───────────────────────────────────────────────────

/** Un JWT HS256 signé de la clé de l'API d'OnlyOffice (`JWT_SECRET`). */
function jwt(charge: Record<string, unknown>, cle: string): string {
  const tete = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const corps = b64(JSON.stringify(charge));
  return `${tete}.${corps}.${createHmac('sha256', cle).update(`${tete}.${corps}`).digest('base64url')}`;
}

export class ConversionRefusee extends Error {}

/**
 * Convertit en PDF le document qu'OnlyOffice lira à `url` (API de
 * conversion, `POST /converter`, mode asynchrone interrogé jusqu'au bout).
 */
export async function convertirEnPdf(url: string, nom: string, cle: string): Promise<Buffer> {
  const secret = process.env.JWT_SECRET?.trim();
  const editeur = await getWopiClientUrl();
  if (!secret || !editeur) throw new ConversionRefusee('OnlyOffice indisponible (clé ou adresse absente)');
  const origine = new URL(editeur).origin;
  const ext = nom.split('.').pop()?.toLowerCase() ?? '';
  const demande = { async: true, filetype: ext, key: cle, outputtype: 'pdf', title: nom.replace(/\.[^.]+$/, '.pdf'), url };
  const corps = JSON.stringify({ ...demande, token: jwt(demande, secret) });
  const fin = Date.now() + DUREE_MAX_MS;
  for (;;) {
    const r = await fetch(`${origine}/converter`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: corps });
    if (!r.ok) throw new ConversionRefusee(`OnlyOffice répond ${r.status}`);
    const rep = (await r.json()) as { endConvert?: boolean; fileUrl?: string; error?: number };
    if (typeof rep.error === 'number') throw new ConversionRefusee(`OnlyOffice : erreur ${rep.error}`);
    if (rep.endConvert && rep.fileUrl) {
      const pdf = await fetch(rep.fileUrl);
      if (!pdf.ok) throw new ConversionRefusee(`le PDF ne se lit pas (${pdf.status})`);
      const octets = Buffer.from(await pdf.arrayBuffer());
      if (octets.subarray(0, 5).toString('latin1') !== '%PDF-') throw new ConversionRefusee('OnlyOffice n’a pas rendu un PDF');
      return octets;
    }
    if (Date.now() > fin) throw new ConversionRefusee('conversion trop longue');
    await new Promise((ok) => setTimeout(ok, ATTENTE_MS));
  }
}

// ─── le balayage ────────────────────────────────────────────────────────────

interface Candidate {
  piece: typeof lmsPieces.$inferSelect;
  auteur: string;
  noeud: Noeud;
  conversion: typeof lmsConversions.$inferSelect | null;
}

/** Les pièces bureautiques des publications en ligne, dont le PDF manque ou date. Pur, une fois lus les nœuds. */
export function aConvertir(cands: Candidate[]): Candidate[] {
  return cands.filter(({ noeud, conversion: c }) => {
    if (!noeud.blobId || !BUREAUTIQUE.test(noeud.name)) return false;
    if (!c) return true;
    if (c.sourceBlob !== noeud.blobId) return true;
    return !c.convertieLe && c.essais < ESSAIS;
  });
}

async function convertirUne(base: ReturnType<typeof baseSis>, lmsId: string, taches: StalwartCredentials, c: Candidate, au?: string): Promise<void> {
  const { piece, noeud } = c;
  const blobId = noeud.blobId as string;
  const cle = createHash('sha256').update(`${piece.id}:${blobId}`).digest('hex').slice(0, 64);
  const url = `${urlDuSocle()}/api/lms/conversion/source/${signerLaSource({ compte: lmsId, blob: blobId, nom: noeud.name, type: noeud.type ?? '', ...(au ? { au } : {}) })}`;
  try {
    const pdf = await convertirEnPdf(url, noeud.name, cle);
    // **Par le compte des tâches**, membre du compte \`lms\` : un blob
    // téléversé avec le jeton de l'auteur va dans *son* compte, et le compte
    // \`lms\` ne peut pas le référencer (« You do not have access to blobId »,
    // 6 nov.). Le PDF se range dans le dossier de la publication de l'auteur.
    const creds = taches;
    const ctx = { serverUrl: creds.serverUrl, authHeader: creds.authHeader, trusted: true };
    const depose = await uploadFileBlob(ctx, lmsId, pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength) as ArrayBuffer, 'application/pdf');

    const [existante] = c.conversion?.pdfPiece ? await base.select().from(lmsPieces).where(eq(lmsPieces.id, c.conversion.pdfPiece)).limit(1) : [];
    let pdfPiece = existante?.id ?? null;
    if (existante) {
      await updateFileNodeBlob(ctx, lmsId, existante.noeud, depose.blobId);
    } else {
      const parent = noeud.parentId as string;
      const freres = await sousArbre(creds, lmsId, parent).catch(() => [] as Noeud[]);
      const partage = (await lirePartages(creds, lmsId, [noeud.id])).get(noeud.id);
      const [id] = await creer(creds, lmsId, [
        { name: nomLibre(freres, parent, noeud.name.replace(/\.[^.]+$/, '.pdf')), parentId: parent, blobId: depose.blobId, type: 'application/pdf', ...(partage ? { shareWith: partage } : {}) }
      ]);
      pdfPiece = randomUUID();
      await base.insert(lmsPieces).values({ id: pdfPiece, publicationId: piece.publicationId, noeud: id, rang: piece.rang, programmeePour: null, publieeLe: piece.publieeLe, rattacheeA: piece.id });
    }
    await base
      .insert(lmsConversions)
      .values({ pieceId: piece.id, sourceBlob: blobId, pdfPiece, essais: 0, echec: null, convertieLe: new Date(), tenteeLe: new Date() })
      .onConflictDoUpdate({ target: lmsConversions.pieceId, set: { sourceBlob: blobId, pdfPiece, essais: 0, echec: null, convertieLe: new Date(), tenteeLe: new Date() } });
  } catch (error) {
    const raison = (error instanceof Error ? error.message : 'inconnu').slice(0, 200);
    const memeSource = c.conversion?.sourceBlob === blobId;
    const essais = (memeSource ? (c.conversion?.essais ?? 0) : 0) + 1;
    await base
      .insert(lmsConversions)
      .values({ pieceId: piece.id, sourceBlob: blobId, pdfPiece: c.conversion?.pdfPiece ?? null, essais, echec: raison, convertieLe: null, tenteeLe: new Date() })
      .onConflictDoUpdate({ target: lmsConversions.pieceId, set: { sourceBlob: blobId, essais, echec: raison, convertieLe: null, tenteeLe: new Date() } });
    logger.warn('LMS : un document bureautique ne s’est pas converti', { piece: piece.id, essais, raison });
  }
}

/** Les pièces en cours de conversion : le balayage et « Publier » ne la lancent pas deux fois. */
const enConversion = new Set<string>();
let balayageEnCours = false;

/**
 * Les pièces bureautiques à convertir — d'une publication, ou de toutes
 * (le balayage) — et leur conversion, une à une. Une pièce programmée
 * attend d'être révélée.
 */
async function convertir(publicationId: string | null, auPlus: number): Promise<void> {
  if (!sisConfiguree() || !process.env.JWT_SECRET?.trim()) return;
  const base = baseSis();
  const lmsId = await dossierRacine(base, 'compte');
  const taches = await droitsDesTaches('lms:conversion');
  if (!lmsId || !taches) return;
  const lignes = await base
    .select({ piece: lmsPieces, auteur: lmsPublications.auteur, compte: lmsPublications.compte })
    .from(lmsPieces)
    .innerJoin(lmsPublications, eq(lmsPublications.id, lmsPieces.publicationId))
    .where(
      and(
        isNull(lmsPieces.rattacheeA),
        isNull(lmsPublications.retireeLe),
        isNotNull(lmsPublications.publieeLe),
        or(isNull(lmsPieces.programmeePour), isNotNull(lmsPieces.publieeLe)),
        ...(publicationId ? [eq(lmsPublications.id, publicationId)] : [])
      )
    );
  if (!lignes.length) return;
  // `lms` se lit au nom du compte des tâches ; un dossier chez son auteur, en son nom (0.42, lot 10.4).
  const mains = new Map<string, StalwartCredentials>();
  const main = async (l: { compte: string | null; auteur: string }): Promise<StalwartCredentials> => {
    if (!l.compte) return taches;
    const connue = mains.get(l.auteur);
    if (connue) return connue;
    const creds: StalwartCredentials = { serverUrl: stalwartInterne(), authHeader: `Bearer ${(await jetonAuNomDe(l.auteur, 'lms-conversion')).jeton}`, username: l.auteur, hasSessionCookie: false, slot: 0, trusted: true };
    mains.set(l.auteur, creds);
    return creds;
  };
  const noeuds = new Map<string, Noeud>();
  const parCompte = new Map<string, { creds: StalwartCredentials; ids: Set<string> }>();
  for (const l of lignes) {
    const compte = l.compte ?? lmsId;
    const g = parCompte.get(compte) ?? { creds: await main(l), ids: new Set<string>() };
    g.ids.add(l.piece.noeud);
    parCompte.set(compte, g);
  }
  for (const [compte, g] of parCompte) {
    const ids = [...g.ids];
    for (let i = 0; i < ids.length; i += 500) for (const n of await lireNoeuds(g.creds, compte, ids.slice(i, i + 500))) noeuds.set(n.id, n);
  }
  const bureautiques = lignes.filter((l) => BUREAUTIQUE.test(noeuds.get(l.piece.noeud)?.name ?? ''));
  if (!bureautiques.length) return;
  const conversions = new Map(
    (await base.select().from(lmsConversions).where(inArray(lmsConversions.pieceId, bureautiques.map((l) => l.piece.id)))).map((c) => [c.pieceId, c])
  );
  const compteDe = new Map(bureautiques.map((l) => [l.piece.id, l]));
  const cands = aConvertir(bureautiques.map((l) => ({ piece: l.piece, auteur: l.auteur, noeud: noeuds.get(l.piece.noeud) as Noeud, conversion: conversions.get(l.piece.id) ?? null })));
  for (const c of cands.filter((x) => !enConversion.has(x.piece.id)).slice(0, auPlus)) {
    enConversion.add(c.piece.id);
    try {
      const l = compteDe.get(c.piece.id);
      await convertirUne(base, l?.compte ?? lmsId, l ? await main(l) : taches, c, l?.compte ? l.auteur : undefined);
    } finally {
      enConversion.delete(c.piece.id);
    }
  }
}

/** Le balayage : le filet des originaux modifiés, des publications d'avant et des échecs à retenter. */
export async function tourDeConversion(): Promise<void> {
  if (balayageEnCours) return;
  balayageEnCours = true;
  try {
    await convertir(null, PAR_TOUR);
  } catch (error) {
    logger.warn('LMS : le balayage des conversions a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
  } finally {
    balayageEnCours = false;
  }
}

/**
 * **Dès « Publier »** — et dès qu'une pièce s'ajoute ou qu'une publication
 * programmée paraît : les documents bureautiques de la publication se
 * convertissent tout de suite, sans faire attendre l'auteur (la réponse
 * part avant). Ce qui échoue, le balayage le reprend.
 */
export function convertirLaPublication(publicationId: string): void {
  void convertir(publicationId, Number.POSITIVE_INFINITY).catch((error) =>
    logger.warn('LMS : la conversion d’une publication a échoué', { publication: publicationId, error: error instanceof Error ? error.message : 'inconnu' })
  );
}

let demarre = false;
export function demarrerLesConversions(): void {
  if (demarre) return;
  demarre = true;
  setInterval(() => {
    void tourDeConversion();
  }, PERIODE_MS).unref?.();
}
