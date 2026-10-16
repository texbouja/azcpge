import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import { decodeFileNodeName } from '@/lib/jmap/filenode-name';
import { getWopiFileNode } from '@/lib/wopi/files';
import { wopiContext } from '@/lib/wopi/request';
import { appliquerAuVerrou, type OperationDeVerrou } from '@/lib/wopi/verrous';
import { nomDeLAdresse } from '@/lib/wopi/porteur';

/**
 * WOPI CheckFileInfo + file-level operations (#425).
 *
 * Called by the WOPI client (Collabora/OnlyOffice/EuroOffice) server-to-server
 * with the access token minted by /api/wopi/launch - there is no session
 * cookie on these requests.
 */

/**
 * ONLYOFFICE treats a document the user may not edit as forced into view
 * mode and warns about it ("Error code: -103" on 9.1), even when the document
 * was opened through the view action. UserCanReview keeps it off that path,
 * and with SupportsReviewing false it grants nothing (amont a2e36e6e, #1187).
 */
const VIEW_ONLY_INFO = { UserCanReview: true, SupportsReviewing: false };

/** GET = CheckFileInfo */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ fileId: string }> },
) {
  try {
    const { fileId } = await params;
    const auth = await wopiContext(request, fileId);
    if (!auth) {
      return NextResponse.json({ error: 'Invalid access token' }, { status: 401 });
    }

    // **Une pièce de message** (0.41, lot 9) : en lecture, sans verrou ; le blob
    // ne change jamais, son identifiant tient lieu de version.
    const { piece } = auth.payload;
    if (piece) {
      return NextResponse.json({
        BaseFileName: piece.nom,
        Size: piece.taille,
        OwnerId: auth.payload.username,
        UserId: auth.payload.username,
        UserFriendlyName: await nomDeLAdresse(auth.payload.username),
        UserCanWrite: false,
        ReadOnly: true,
        UserCanNotWriteRelative: true,
        SupportsUpdate: false,
        SupportsLocks: false,
        ...VIEW_ONLY_INFO,
        Version: piece.blobId,
        PostMessageOrigin: auth.payload.origin,
      });
    }

    const node = await getWopiFileNode(auth.ctx, auth.payload.accountId, auth.noeud);
    if (!node || !node.blobId) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    return NextResponse.json({
      BaseFileName: decodeFileNodeName(node.name),
      Size: node.size,
      OwnerId: auth.payload.username,
      UserId: auth.payload.username,
      UserFriendlyName: await nomDeLAdresse(auth.payload.username),
      UserCanWrite: auth.payload.canWrite,
      UserCanNotWriteRelative: true,
      SupportsUpdate: true,
      // Les verrous, tenus par le socle (0.50, lot 2).
      SupportsLocks: true,
      SupportsGetLock: true,
      ...(auth.payload.canWrite ? {} : VIEW_ONLY_INFO),
      LastModifiedTime: node.modified,
      Version: node.blobId,
      PostMessageOrigin: auth.payload.origin,
    });
  } catch (error) {
    logger.error('WOPI CheckFileInfo failed', {
      error: error instanceof Error ? error.message : 'Unknown',
    });
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

const LOCK_OPERATIONS = new Set<string>(['LOCK', 'UNLOCK', 'REFRESH_LOCK', 'GET_LOCK']);

/**
 * POST = Lock, Unlock, RefreshLock, GetLock (0.50, lot 2). Un FileNode n'a
 * pas de verrou : le socle les tient (`lib/wopi/verrous.ts`). Un
 * laissez-passer en lecture ne réserve rien : il ne fait que lire le verrou.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ fileId: string }> },
) {
  try {
    const { fileId } = await params;
    const auth = await wopiContext(request, fileId);
    if (!auth) {
      return NextResponse.json({ error: 'Invalid access token' }, { status: 401 });
    }

    const operation = request.headers.get('X-WOPI-Override')?.toUpperCase() || '';
    if (!LOCK_OPERATIONS.has(operation)) {
      return NextResponse.json({ error: 'Unsupported operation' }, { status: 501 });
    }
    const verrou = request.headers.get('X-WOPI-Lock') ?? '';
    const ancien = request.headers.get('X-WOPI-OldLock') ?? undefined;
    const reponse = !auth.payload.canWrite && operation !== 'GET_LOCK'
      ? await appliquerAuVerrou(auth.payload.accountId, auth.noeud, { operation: 'GET_LOCK', verrou }).then((r) => ({ ...r, statut: 409 as const }))
      : await appliquerAuVerrou(auth.payload.accountId, auth.noeud, { operation: operation as OperationDeVerrou, verrou, ancien });

    const headers = new Headers();
    if (reponse.enTete !== undefined) headers.set('X-WOPI-Lock', reponse.enTete);
    return new NextResponse(null, { status: reponse.statut, headers });
  } catch (error) {
    logger.error('WOPI lock failed', {
      error: error instanceof Error ? error.message : 'Unknown',
    });
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
