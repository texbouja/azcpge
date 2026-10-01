import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';
import { sessionCookieName } from '@/lib/auth/session-cookie';
import { readStalwartAuthContextFromStore } from '@/lib/stalwart/auth-context';
import { isTrustedJmapServerUrl } from '@/lib/stalwart/server-fetch';
import { MAX_ACCOUNT_SLOTS } from '@/lib/account-utils';
import { identiteDuSocle, stalwartInterne } from '@/lib/identite/mode';
import { jetonPourStalwart } from '@/lib/identite/jeton';

export interface StalwartCredentials {
  /** URL of the JMAP server (used for JMAP + management method calls) */
  serverUrl: string;
  authHeader: string;
  username: string;
  hasSessionCookie: boolean;
  slot: number;
  /**
   * Whether `serverUrl` matches an admin-configured server. A `false` here
   * means the user picked the URL themselves (`allowCustomJmapEndpoint`), so
   * server-side requests to it must use the rebinding-safe fetch - see
   * `fetchJmapServer` in `@/lib/stalwart/server-fetch`.
   */
  trusted: boolean;
}

function parseSlot(raw: string | null): number | null {
  if (raw === null) return null;
  const slot = parseInt(raw, 10);
  return Number.isNaN(slot) || slot < 0 || slot >= MAX_ACCOUNT_SLOTS ? null : slot;
}

const ALL_SLOTS = Array.from({ length: MAX_ACCOUNT_SLOTS }, (_, i) => i);

function getCandidateSlots(request: NextRequest): number[] {
  const requestedSlot = parseSlot(request.headers.get('X-JMAP-Cookie-Slot'))
    ?? parseSlot(request.nextUrl.searchParams.get('slot'));

  return requestedSlot === null ? ALL_SLOTS : [requestedSlot];
}

/**
 * **Sous l'identité du socle** (chantier 0.15), les identifiants viennent de
 * la session Better Auth : un jeton frais, signé par le socle, et Stalwart
 * joint par le réseau des conteneurs. Aucun en-tête retenu dans un cookie —
 * l'aperçu d'une notification, appelé onglet fermé, en obtient un aussi.
 */
async function identifiantsDuSocle(request: NextRequest): Promise<StalwartCredentials | null> {
  const jeton = await jetonPourStalwart(request.headers);
  if (!jeton) return null;
  return {
    serverUrl: stalwartInterne(),
    authHeader: `Bearer ${jeton.jeton}`,
    username: jeton.adresse,
    hasSessionCookie: true,
    slot: 0,
    trusted: true,
  };
}

export async function getStalwartCredentials(request: NextRequest): Promise<StalwartCredentials | null> {
  if (identiteDuSocle()) return identifiantsDuSocle(request);

  const cookieStore = await cookies();

  for (const slot of getCandidateSlots(request)) {
    const context = readStalwartAuthContextFromStore(cookieStore, slot);
    if (!context) continue;

    const serverUrl = context.serverUrl.replace(/\/+$/, '');
    return {
      serverUrl,
      authHeader: context.authHeader,
      username: context.username,
      hasSessionCookie: !!cookieStore.get(sessionCookieName(slot))?.value,
      slot,
      trusted: await isTrustedJmapServerUrl(serverUrl),
    };
  }

  return null;
}
