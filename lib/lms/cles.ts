import { eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { lmsCles } from '@/db/schema';
import { decryptPayload, encryptPayload } from '@/lib/auth/crypto';
import { serverStalwartJmap } from '@/lib/stalwart/jmap-server';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import type { StalwartCredentials } from '@/lib/stalwart/credentials';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **La clé que l'auteur délègue au minuteur** (plan 0.20, § 9 ; FOUNDATIONS,
 * décision 8 amendée).
 *
 * Programmer est un geste de l'auteur dont l'effet est différé : le socle
 * l'exécute à l'heure dite **en son nom**, avec un mot de passe
 * d'application que l'auteur crée en programmant. Aucun compte de service.
 *
 * - **Bornée à ce qu'il faut** : poser un partage, déplacer une pièce,
 *   envoyer l'avis, se détruire. Ni lecture du courrier, ni agenda.
 * - **Une par auteur** : Stalwart n'en accorde que cinq par compte (mesuré,
 *   `overQuota`). Elle dure jusqu'à la dernière échéance de l'auteur et se
 *   remplace quand il en programme une plus lointaine.
 * - **Chiffrée en base** par le secret de session du socle, jamais en clair.
 * - **Sans borne d'adresse** : aucune des adresses essayées n'a laissé passer
 *   le socle (mesuré le 24 sept.) — Stalwart ne voit pas celle qu'on croit.
 */
export const PERMISSIONS_DE_LA_CLE = [
  'authenticate',
  'jmapFileNodeGet',
  'jmapFileNodeQuery',
  'jmapFileNodeUpdate',
  'jmapPrincipalQuery',
  'jmapPrincipalGet',
  'emailSend',
  'jmapEmailCreate',
  'jmapEmailSubmissionCreate',
  'jmapIdentityGet',
  'jmapMailboxQuery',
  'jmapMailboxGet',
  'sysAppPasswordDestroy'
] as const;

/** La marge après la dernière échéance : un minuteur en retard trouve encore sa clé. */
const MARGE_MS = 6 * 60 * 60 * 1000;

const GESTION = ['urn:ietf:params:jmap:core', 'urn:stalwart:jmap'];

type Reponse = [string, Record<string, unknown>, string];

async function compteDe(creds: StalwartCredentials): Promise<string> {
  const session = await fetchJmapSession(creds.serverUrl, creds.authHeader, { trusted: creds.trusted });
  const id = session?.primaryAccounts?.['urn:stalwart:jmap'];
  if (!id) throw new Error('Le document de session ne dit pas le compte courant.');
  return id;
}

async function detruireCle(creds: StalwartCredentials, accountId: string, cleId: string): Promise<void> {
  await serverStalwartJmap(creds, [['x:AppPassword/set', { accountId, destroy: [cleId] }, 'd']], GESTION);
}

/**
 * **Assure à l'auteur une clé qui vit jusqu'à `echeance`.** Celle qu'il a
 * déjà sert si elle dure assez ; sinon elle est remplacée — au nom de
 * l'auteur, qui agit à cet instant.
 */
export async function assurerLaCle(
  base: Base,
  creds: StalwartCredentials,
  auteur: string,
  echeance: Date,
  /** L'adresse publique du socle, pour le lien de l'avis que le minuteur enverra. */
  origine: string
): Promise<void> {
  const [actuelle] = await base.select().from(lmsCles).where(eq(lmsCles.auteur, auteur)).limit(1);
  const voulue = new Date(echeance.getTime() + MARGE_MS);

  if (actuelle && actuelle.expireLe.getTime() >= voulue.getTime()) return;

  const accountId = await compteDe(creds);
  const reponses = (await serverStalwartJmap(
    creds,
    [
      [
        'x:AppPassword/set',
        {
          accountId,
          create: {
            cle: {
              description: 'LMS — publications programmées',
              expiresAt: voulue.toISOString().replace(/\.\d{3}Z$/, 'Z'),
              permissions: {
                '@type': 'Replace',
                permissions: Object.fromEntries(PERMISSIONS_DE_LA_CLE.map((p) => [p, true]))
              }
            }
          }
        },
        'c'
      ]
    ],
    GESTION
  )) as unknown as Reponse[];

  const cree = (reponses[0][1].created as Record<string, { id: string; secret: string }> | undefined)?.cle;
  if (!cree?.secret) {
    const refus = Object.values((reponses[0][1].notCreated ?? {}) as Record<string, { description?: string }>)[0];
    throw new Error(refus?.description ?? 'La clé n’a pas pu être créée.');
  }

  const chiffre = encryptPayload({ v: 1, t: 'lms-cle', secret: cree.secret, origine }, 'lms-cle');

  await base
    .insert(lmsCles)
    .values({ auteur, cleId: cree.id, chiffre, expireLe: voulue })
    .onConflictDoUpdate({ target: lmsCles.auteur, set: { cleId: cree.id, chiffre, expireLe: voulue } });

  // L'ancienne se détruit une fois la nouvelle en place : jamais d'instant
  // où l'auteur n'aurait aucune clé valable.
  if (actuelle) await detruireCle(creds, accountId, actuelle.cleId).catch(() => undefined);
}

/** Les credentials que la clé d'un auteur donne au minuteur, ou rien. */
export async function credentialsDeLaCle(
  base: Base,
  auteur: string,
  serverUrl: string
): Promise<{ creds: StalwartCredentials; cleId: string; origine: string } | null> {
  const [ligne] = await base.select().from(lmsCles).where(eq(lmsCles.auteur, auteur)).limit(1);
  if (!ligne || ligne.expireLe.getTime() < Date.now()) return null;

  const clair = decryptPayload(ligne.chiffre, 'lms-cle');
  const secret = typeof clair?.secret === 'string' ? clair.secret : null;
  if (!secret) return null;

  return {
    cleId: ligne.cleId,
    origine: typeof clair?.origine === 'string' ? clair.origine : '',
    creds: {
      serverUrl,
      authHeader: 'Basic ' + Buffer.from(`${auteur}:${secret}`).toString('base64'),
      username: auteur,
      hasSessionCookie: false,
      slot: 0,
      trusted: true
    }
  };
}

/** Quand plus rien n'attend l'auteur, la clé se détruit — par elle-même. */
export async function retirerLaCle(base: Base, auteur: string, serverUrl: string): Promise<void> {
  const cle = await credentialsDeLaCle(base, auteur, serverUrl);
  await base.delete(lmsCles).where(eq(lmsCles.auteur, auteur));
  if (!cle) return;
  const accountId = await compteDe(cle.creds).catch(() => null);
  if (accountId) await detruireCle(cle.creds, accountId, cle.cleId).catch(() => undefined);
}
