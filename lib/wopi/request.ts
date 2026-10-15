import type { NextRequest } from 'next/server';
import { isTrustedJmapServerUrl } from '@/lib/stalwart/server-fetch';
import type { WopiJmapContext } from '@/lib/wopi/files';
import { verifyWopiToken, type WopiTokenPayload } from '@/lib/wopi/token';
import { contexteDuPorteur, droitsDuPorteur, lireLePorteur, sessionVivante } from '@/lib/wopi/porteur';
import { lireIdWopi } from '@/lib/wopi/identifiant';

/**
 * Authenticate an incoming WOPI request (called by the editor
 * server-to-server, no session cookie) from its `access_token` query
 * parameter, scoped to the fileId in the URL.
 */
export async function wopiContext(
  request: NextRequest,
  fileId: string,
): Promise<{ payload: WopiTokenPayload; ctx: WopiJmapContext; noeud: string } | null> {
  const payload = verifyWopiToken(request.nextUrl.searchParams.get('access_token'), fileId);
  if (!payload) return null;
  // L'identifiant de l'adresse est `compte~nœud` (0.50) : le compte doit être
  // celui du laissez-passer ; le nœud est ce que JMAP connaît.
  const lu = lireIdWopi(fileId);
  if (!lu || lu.compte !== payload.accountId) return null;
  const noeud = lu.noeud;
  // **Sous l'identité du socle** (0.50, lot 1) : le compte se relit à chaque
  // appel, et la clé de Files se signe pour celui-ci. Un compte fermé, ou
  // qui a perdu son rôle, n'ouvre ni n'écrit plus.
  if (payload.sujet) {
    // La session qui l'a ouvert, déconnectée : plus rien (0.41, lot 4). Un laissez-passer d'avant n'en porte pas.
    if (payload.session && !(await sessionVivante(payload.session))) return null;
    const compte = await lireLePorteur(payload.sujet);
    if (!compte) return null;
    const droits = droitsDuPorteur({ roles: compte.roles, ferme: compte.ferme, regarde: !!payload.regarde }, payload.canWrite);
    if (!droits.ouvrir) return null;
    return {
      payload: { ...payload, username: compte.adresse, canWrite: droits.ecrire },
      ctx: await contexteDuPorteur(compte.adresse, payload.sujet),
      noeud,
    };
  }
  if (!payload.authHeader) return null;
  // Trust is re-derived from the current config, not persisted in the token
  // (mirrors lib/stalwart/server-fetch.ts): removing a server from the config
  // immediately drops its tokens to the rebinding-safe fetch path. A server on
  // the webmail's own origin (the dev mock) is this process itself - the
  // public-URL guard would refuse localhost, so it counts as trusted.
  const sameOrigin = (() => {
    try {
      return new URL(payload.serverUrl).origin === payload.origin;
    } catch {
      return false;
    }
  })();
  const trusted = sameOrigin || await isTrustedJmapServerUrl(payload.serverUrl);
  return {
    payload,
    ctx: { serverUrl: payload.serverUrl, authHeader: payload.authHeader, trusted },
    noeud,
  };
}
