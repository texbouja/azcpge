import { NextResponse, type NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes } from '@/db/schema';
import { getStalwartCredentials, type StalwartCredentials } from '@/lib/stalwart/credentials';
import { fetchJmapServer } from '@/lib/stalwart/server-fetch';
import { compteLms } from '@/lib/lms/fichiers';
import { comptePersonnel, exigerLaPlace, marquerARefaire, mesurerLeQuota, QuotaDepasse, tailleDesBlobs } from '@/lib/sis/quota';
import type { EcritureDeFichiers } from '@/lib/identite/relais-jmap';

/**
 * **Le quota aux portes de *Files*** (chantier 0.10.4, lot 3) — le relais
 * JMAP du socle. Rend l'erreur JMAP qui refuse la requête entière, ou rien.
 *
 * - **Un élève n'écrit pas dans le Drive du centre** : rien, ni dépôt, ni
 *   renommage, ni suppression. Les pièces du LMS y entrent par les écrans des
 *   professeurs, qui écrivent côté serveur et ne passent pas ici.
 * - **Un dépôt qui ferait dépasser** est refusé : dans son compte, ou dans le
 *   Drive du centre. Un dépôt dans le compte d'un autre qui l'a partagé pèse
 *   sur cet autre, que le plafond de Stalwart borne.
 */
export async function refusDesFichiers(request: NextRequest, ecritures: EcritureDeFichiers[]): Promise<Record<string, unknown> | null> {
  const creds = await getStalwartCredentials(request);
  // Sans session du socle, Stalwart jugera le jeton lui-même.
  if (!creds) return null;
  const base = baseSis();
  const adresse = creds.username.trim().toLowerCase();
  const [[personne], lmsId, personnel] = await Promise.all([
    base.select({ statut: personnes.statut }).from(personnes).where(eq(personnes.email, adresse)).limit(1),
    compteLms(creds, adresse.split('@')[1] ?? ''),
    comptePersonnel(creds)
  ]);

  if (personne?.statut === 'eleve' && lmsId && ecritures.some((e) => e.accountId === lmsId)) {
    return { type: 'forbidden', description: 'lms_en_lecture' };
  }

  const comptes = [personnel, lmsId].filter((c): c is string => !!c);
  const comptees = ecritures.filter((e) => comptes.includes(e.accountId));
  const blobIds = comptees.flatMap((e) => e.blobIds);
  // Un retrait, un renommage, un déplacement : la place change, la mesure est à refaire.
  if (!blobIds.length) {
    if (comptees.length) await marquerARefaire(base, adresse);
    return null;
  }
  try {
    const ajout = await tailleDesBlobs(creds, blobIds, [...comptes, ...comptees.map((e) => e.accountId)]);
    await exigerLaPlace(creds, base, ajout, 'files');
    return null;
  } catch (error) {
    if (error instanceof QuotaDepasse) return { type: 'overQuota', description: 'quota_depasse', ...error.detail };
    throw error;
  }
}

function refusHttp(error: unknown): NextResponse | null {
  return error instanceof QuotaDepasse ? NextResponse.json(error.detail, { status: 413 }) : null;
}

/**
 * **Le relais WebDAV** — il n'adresse que le compte de qui agit. Un `PUT`
 * pèse sa longueur, moins le fichier qu'il remplace ; sans longueur annoncée,
 * il est refusé (411). Un `COPY` dupliquerait un dossier entier sans qu'on en
 * sache la taille : il est fermé à qui a un quota. Rend la réponse de refus,
 * ou rien.
 */
export async function refusAuWebdav(creds: StalwartCredentials, methode: string, cible: string, longueur: string | null): Promise<NextResponse | null> {
  if (methode === 'DELETE' || methode === 'MOVE') {
    await marquerARefaire(() => baseSis(), creds.username);
    return null;
  }
  if (methode !== 'PUT' && methode !== 'COPY') return null;
  const base = baseSis();
  if (methode === 'COPY') {
    const c = await mesurerLeQuota(creds, base);
    if (c.quota !== null) return NextResponse.json({ error: 'copie_fermee' }, { status: 403 });
    await marquerARefaire(base, creds.username);
    return null;
  }
  const n = Number(longueur);
  if (longueur === null || !Number.isSafeInteger(n) || n < 0) return NextResponse.json({ error: 'longueur_requise' }, { status: 411 });
  const avant = await fetchJmapServer(cible, { method: 'HEAD', headers: { Authorization: creds.authHeader } }, creds.trusted);
  const remplace = avant.ok ? Number(avant.headers.get('content-length')) || 0 : 0;
  try {
    await exigerLaPlace(creds, base, n - remplace, 'webdav');
    return null;
  } catch (error) {
    const r = refusHttp(error);
    if (r) return r;
    throw error;
  }
}

/**
 * **WOPI** — la suite bureautique enregistre un document : le nouveau contenu,
 * moins l'ancien. Dans le Drive du centre, un élève n'enregistre rien.
 */
export async function refusAuWopi(
  creds: StalwartCredentials,
  accountId: string,
  nouveau: number,
  ancien: number
): Promise<NextResponse | null> {
  const base = baseSis();
  const adresse = creds.username.trim().toLowerCase();
  const [[personne], lmsId, personnel] = await Promise.all([
    base.select({ statut: personnes.statut }).from(personnes).where(eq(personnes.email, adresse)).limit(1),
    compteLms(creds, adresse.split('@')[1] ?? ''),
    comptePersonnel(creds)
  ]);
  if (accountId === lmsId && personne?.statut === 'eleve') return NextResponse.json({ error: 'lms_en_lecture' }, { status: 403 });
  if (accountId !== lmsId && accountId !== personnel) return null;
  try {
    await exigerLaPlace(creds, base, nouveau - ancien, 'wopi');
    return null;
  } catch (error) {
    const r = refusHttp(error);
    if (r) return r;
    throw error;
  }
}
