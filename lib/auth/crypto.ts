import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto';
import { logger } from '@/lib/logger';
import { getSessionSecret } from '@/lib/auth/session-secret';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

const MIN_SECRET_LENGTH = 32;

function getKey(): Buffer {
  const secret = getSessionSecret();
  if (!secret) throw new Error('SESSION_SECRET not configured');
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `SESSION_SECRET must be at least ${MIN_SECRET_LENGTH} characters (got ${secret.length}). ` +
      `Generate one with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
    );
  }
  return createHash('sha256').update(secret).digest();
}

/**
 * `seen` — l'instant de la dernière activité constatée, en millisecondes.
 *
 * Il est **facultatif** : un cookie posé avant ce champ se déchiffre sans lui
 * et vaut « jamais vu ». On déploie le code qui tolère les deux formes, puis
 * les cookies se remplissent d'eux-mêmes à leur première écriture — il n'y a
 * pas de migration à conduire, et personne n'est déconnecté par le
 * déploiement.
 */
export interface SessionMeta {
  /** Dernière activité constatée, en millisecondes. */
  seen?: number;
  /**
   * Le cookie doit-il survivre à la fermeture du navigateur ?
   *
   * Il vit **dans la charge chiffrée** et non dans les seules options du
   * cookie, parce qu'un cookie ne renvoie que son nom et sa valeur : le
   * serveur ne peut pas relire sa propre durée. Sans ça, le premier
   * rafraîchissement d'horodatage promouvrait en persistant le cookie de
   * session d'un poste partagé — l'inverse exact du but.
   */
  persist?: boolean;
}

export function encryptSession(
  serverUrl: string,
  username: string,
  password: string,
  meta: SessionMeta = {}
): string {
  const key = getKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const payload = JSON.stringify({ v: 1, serverUrl, username, password, seen: meta.seen, persist: meta.persist });
  const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return Buffer.concat([iv, tag, encrypted]).toString('base64');
}

export function decryptSession(
  token: string
): { serverUrl: string; username: string; password: string; seen?: number; persist?: boolean } | null {
  try {
    const key = getKey();
    const data = Buffer.from(token, 'base64');
    if (data.length < IV_LENGTH + TAG_LENGTH) return null;

    const iv = data.subarray(0, IV_LENGTH);
    const tag = data.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
    const encrypted = data.subarray(IV_LENGTH + TAG_LENGTH);

    const decipher = createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);

    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    const parsed = JSON.parse(decrypted.toString('utf8'));

    if (parsed.v !== 1 || !parsed.serverUrl || !parsed.username || !parsed.password) return null;

    // `seen` et `persist` sont facultatifs : les cookies posés avant eux se
    // déchiffrent sans, et valent respectivement « jamais vu » et « on ne
    // sait pas », deux valeurs que les appelants savent traiter.
    return {
      serverUrl: parsed.serverUrl,
      username: parsed.username,
      password: parsed.password,
      seen: typeof parsed.seen === 'number' ? parsed.seen : undefined,
      persist: typeof parsed.persist === 'boolean' ? parsed.persist : undefined,
    };
  } catch (error) {
    logger.warn('Session decryption failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return null;
  }
}

export function encryptPayload(payload: Record<string, unknown>): string {
  const key = getKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const json = JSON.stringify(payload);
  const encrypted = Buffer.concat([cipher.update(json, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return Buffer.concat([iv, tag, encrypted]).toString('base64');
}

export function decryptPayload(token: string): Record<string, unknown> | null {
  try {
    const key = getKey();
    const data = Buffer.from(token, 'base64');
    if (data.length < IV_LENGTH + TAG_LENGTH) return null;

    const iv = data.subarray(0, IV_LENGTH);
    const tag = data.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
    const encrypted = data.subarray(IV_LENGTH + TAG_LENGTH);

    const decipher = createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);

    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return JSON.parse(decrypted.toString('utf8'));
  } catch (error) {
    logger.warn('Payload decryption failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return null;
  }
}
