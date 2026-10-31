import { eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { lmsCles } from '@/db/schema';
import { decryptPayload, encryptPayload } from '@/lib/auth/crypto';
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { jetonAuNomDe } from '@/lib/identite/jeton';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Ce que l'auteur délègue au minuteur** (plan 0.20, § 9 ; FOUNDATIONS,
 * décision 8 amendée ; 0.20.5).
 *
 * Programmer est un geste de l'auteur dont l'effet est différé : le socle
 * l'exécute à l'heure dite **en son nom**. Aucun compte de service.
 *
 * Jusqu'au 3 oct., c'était un mot de passe d'application que l'auteur créait
 * en programmant ; depuis 0.15.2, Stalwart n'accepte plus de mot de passe sur
 * le web — un mot de passe d'application ne sert qu'en IMAP et SMTP —, et le
 * minuteur était refusé (401) sans que personne le voie. Le socle, émetteur
 * des identités, signe désormais le jeton de l'auteur au moment d'agir,
 * comme il le fait pour les documents publiés et la banque.
 *
 * La ligne de `lms_cles` garde ce que le geste de programmer a dit : l'adresse
 * publique du socle, pour le lien de l'avis, et l'échéance la plus lointaine.
 * `cle_id` ne désigne plus qu'un ancien mot de passe d'application, détruit
 * au passage.
 */

/** Le marqueur d'une ligne sans mot de passe d'application. */
const SANS_MOT_DE_PASSE = '';

const MARGE_MS = 6 * 60 * 60 * 1000;

const GESTION = ['urn:ietf:params:jmap:core', 'urn:stalwart:jmap'];

async function compteDe(creds: StalwartCredentials): Promise<string> {
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const id = session?.primaryAccounts?.['urn:stalwart:jmap'];
  if (!id) throw new Error('Le document de session ne dit pas le compte courant.');
  return id;
}

/** Détruit un ancien mot de passe d'application ; ce qui échoue expire de lui-même. */
async function detruireLAncien(creds: StalwartCredentials, cleId: string): Promise<void> {
  if (!cleId) return;
  const accountId = await compteDe(creds).catch(() => null);
  if (accountId) await serverStalwartJmap(creds, [['x:AppPassword/set', { accountId, destroy: [cleId] }, 'd']], GESTION).catch(() => undefined);
}

export async function assurerLaCle(
  base: Base,
  creds: StalwartCredentials,
  auteur: string,
  echeance: Date,
  /** L'adresse publique du socle, pour le lien de l'avis que le minuteur enverra. */
  origine: string
): Promise<void> {
  const [actuelle] = await base.select().from(lmsCles).where(eq(lmsCles.auteur, auteur)).limit(1);
  const voulue = new Date(Math.max(echeance.getTime() + MARGE_MS, actuelle?.expireLe.getTime() ?? 0));
  const chiffre = encryptPayload({ v: 2, t: 'lms-cle', origine }, 'lms-cle');

  await base
    .insert(lmsCles)
    .values({ auteur, cleId: SANS_MOT_DE_PASSE, chiffre, expireLe: voulue })
    .onConflictDoUpdate({ target: lmsCles.auteur, set: { cleId: SANS_MOT_DE_PASSE, chiffre, expireLe: voulue } });

  if (actuelle?.cleId) await detruireLAncien(creds, actuelle.cleId);
}

/**
 * **Les credentials du minuteur pour un auteur** : son jeton, signé par le
 * socle, et l'adresse publique gardée en programmant — à défaut, celle du
 * serveur. Le minuteur n'agit que pour ce que l'auteur a programmé ; une
 * échéance dépassée ne l'empêche plus d'achever ce qui attend.
 */
export async function credentialsDeLaCle(
  base: Base,
  auteur: string,
  serverUrl: string
): Promise<{ creds: StalwartCredentials; cleId: string; origine: string }> {
  const [ligne] = await base.select().from(lmsCles).where(eq(lmsCles.auteur, auteur)).limit(1);
  const clair = ligne ? decryptPayload(ligne.chiffre, 'lms-cle') : null;
  const { jeton } = await jetonAuNomDe(auteur, 'lms-minuteur');

  return {
    cleId: ligne?.cleId ?? SANS_MOT_DE_PASSE,
    origine: typeof clair?.origine === 'string' && clair.origine ? clair.origine : serverUrl,
    creds: {
      serverUrl,
      authHeader: `Bearer ${jeton}`,
      username: auteur,
      hasSessionCookie: false,
      slot: 0,
      trusted: true
    }
  };
}

/** Quand plus rien n'attend l'auteur, sa ligne s'efface, et l'ancien mot de passe avec elle. */
export async function retirerLaCle(base: Base, auteur: string, serverUrl: string): Promise<void> {
  const cle = await credentialsDeLaCle(base, auteur, serverUrl);
  await base.delete(lmsCles).where(eq(lmsCles.auteur, auteur));
  await detruireLAncien(cle.creds, cle.cleId);
}
