import { NextRequest, NextResponse } from 'next/server';
import { rejectCrossOriginRequest } from '@/lib/security/same-origin';
import { logger } from '@/lib/logger';
import { configManager } from '@/lib/admin/config-manager';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { fetchJmapSession } from '@/lib/stalwart/jmap-api';
import { getWopiActions, buildWopiActionUrl } from '@/lib/wopi/discovery';
import { getWopiFileNode } from '@/lib/wopi/files';
import { mintWopiToken } from '@/lib/wopi/token';
import { idWopi } from '@/lib/wopi/identifiant';
import { identiteDuSocle } from '@/lib/identite/mode';
import { droitsDuPorteur, porteurDeLaSession } from '@/lib/wopi/porteur';
import { origineDe } from '@/lib/lms/origine';

/**
 * POST /api/wopi/launch  { fileId: string, accountId?: string }
 *
 * Mints a WOPI access token scoped to one file node and returns the editor
 * URL to POST it to (#425). Session-authenticated - this is the only WOPI
 * route the browser calls; everything under /api/wopi/files is called by the
 * editor server-to-server with the token minted here.
 */
export async function POST(request: NextRequest) {
  // CSRF gate (GHSA-9mvj-98f5-9q6g): this handler acts with the caller's
  // session cookie, which SameSite=Lax still sends from a same-site page.
  const crossOrigin = rejectCrossOriginRequest(request);
  if (crossOrigin) return crossOrigin;
  try {
    const creds = await getStalwartCredentials(request);
    if (!creds) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    // **Sous l'identité du socle** (0.50, lot 1) : l'éditeur est aux rôles
    // qui l'ont, et le laissez-passer porte le compte, non sa clé.
    const porteur = identiteDuSocle() ? await porteurDeLaSession(request.headers) : null;
    if (identiteDuSocle() && (!porteur || !droitsDuPorteur(porteur, false).ouvrir)) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = (await request.json().catch(() => null)) as { fileId?: unknown; accountId?: unknown } | null;
    const fileId = typeof body?.fileId === 'string' ? body.fileId : '';
    if (!fileId) {
      return NextResponse.json({ error: 'fileId is required' }, { status: 400 });
    }

    const actions = await getWopiActions();
    if (!actions) {
      return NextResponse.json({ error: 'No document editor is configured' }, { status: 503 });
    }

    // The dev mock stores a relative serverUrl (/api/dev-jmap); resolve it
    // against this request's origin so server-side calls can reach it. A
    // same-origin server (the mock) is this process itself - the public-URL
    // guard would refuse localhost, so it counts as trusted.
    const serverUrl = new URL(creds.serverUrl, request.nextUrl.origin).toString().replace(/\/+$/, '');
    const trusted = creds.trusted || new URL(serverUrl).origin === request.nextUrl.origin;
    const ctx = { serverUrl, authHeader: creds.authHeader, trusted };

    let accountId = typeof body?.accountId === 'string' ? body.accountId : '';
    if (!accountId) {
      const session = await fetchJmapSession(serverUrl, creds.authHeader, { trusted });
      accountId =
        session?.primaryAccounts?.['urn:ietf:params:jmap:filenode'] ||
        Object.keys(session?.accounts ?? {})[0] ||
        '';
    }
    if (!accountId) {
      return NextResponse.json({ error: 'No files account' }, { status: 404 });
    }

    const node = await getWopiFileNode(ctx, accountId, fileId);
    if (!node || !node.blobId) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    const ext = node.name.split('.').pop()?.toLowerCase() || '';
    const modifiable = node.myRights ? !!node.myRights.mayModifyContent : true;
    const canWrite = porteur ? droitsDuPorteur(porteur, modifiable).ecrire : modifiable;
    // Un document vide est un document neuf (0.50, lot 6) : OnlyOffice le crée par `editnew`.
    const neuf = canWrite && (node.size ?? 0) === 0 ? actions.editnew[ext] : undefined;
    const urlsrc = neuf || (canWrite && actions.edit[ext]) || actions.view[ext] || actions.edit[ext];
    if (!urlsrc) {
      return NextResponse.json({ error: 'File type not supported by the editor' }, { status: 415 });
    }
    const editable = canWrite && (!!neuf || !!actions.edit[ext]);

    // Where the editor reaches this webmail. Deployments where the editor
    // sees a different host than the browser (docker networks, split DNS)
    // override it via wopiHostUrl.
    // Derrière nginx, `request.nextUrl.origin` est l'adresse interne du
    // conteneur : l'origine publique se lit dans ses en-têtes (0.50, lot 5).
    const publique = origineDe(request);
    const hostBase =
      configManager.get<string>('wopiHostUrl', '').trim().replace(/\/+$/, '') ||
      publique;
    // Unique sur la plateforme (`compte~nœud`) : OnlyOffice réunit qui ouvre le même (0.50).
    const unique = idWopi(accountId, fileId);
    const wopiSrc = `${hostBase}/api/wopi/files/${encodeURIComponent(unique)}`;

    const { token, expiresAt } = mintWopiToken({
      serverUrl,
      ...(porteur ? { sujet: porteur.sujet, regarde: porteur.regarde, session: porteur.session } : { authHeader: creds.authHeader }),
      username: porteur?.adresse ?? creds.username,
      accountId,
      fileId: unique,
      canWrite: editable,
      origin: publique,
    });

    return NextResponse.json({
      url: buildWopiActionUrl(urlsrc, wopiSrc),
      accessToken: token,
      accessTokenTtl: expiresAt,
      readOnly: !editable,
    });
  } catch (error) {
    logger.error('WOPI launch failed', {
      error: error instanceof Error ? error.message : 'Unknown',
    });
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
