import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

/**
 * **Une pièce de message dans l'éditeur** (0.41, lot 9 — transposé de l'amont
 * #1047) : en lecture, sans verrou, servie depuis son blob ; rien ne s'y écrit.
 */
vi.mock('@/lib/auth/session-secret', () => ({ getSessionSecret: () => 'x'.repeat(32), hasSessionSecret: () => true }));
vi.mock('@/lib/wopi/porteur', () => ({
  sessionVivante: async () => true,
  lireLePorteur: async () => ({ adresse: 'prof@mpstar.ma', roles: ['tutor'], ferme: false }),
  droitsDuPorteur: (_p: unknown, modifiable: boolean) => ({ ouvrir: true, ecrire: modifiable }),
  contexteDuPorteur: async () => ({ serverUrl: 'http://stalwart', authHeader: 'Bearer frais', trusted: true }),
  nomDeLAdresse: async () => 'Un Professeur',
}));
const getWopiFileNode = vi.fn();
const downloadFileBlob = vi.fn();
vi.mock('@/lib/wopi/files', () => ({ getWopiFileNode, downloadFileBlob, uploadFileBlob: vi.fn(), updateFileNodeBlob: vi.fn() }));

const { mintWopiToken } = await import('@/lib/wopi/token');
const { idWopi, noeudDeLaPiece } = await import('@/lib/wopi/identifiant');
const infos = await import('@/app/api/wopi/files/[fileId]/route');
const contenu = await import('@/app/api/wopi/files/[fileId]/contents/route');

const id = idWopi('c1', noeudDeLaPiece('blob-7'));
const piece = { blobId: 'blob-7', nom: 'rapport.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', taille: 4096 };
const { token } = mintWopiToken({ serverUrl: 'http://stalwart', sujet: 'u1', username: 'prof@mpstar.ma', accountId: 'c1', fileId: id, piece, canWrite: false, origin: 'https://az.mpstar.ma' });
const url = (suffixe = '') => `https://az.mpstar.ma/api/wopi/files/${encodeURIComponent(id)}${suffixe}?access_token=${token}`;
const params = { params: Promise.resolve({ fileId: id }) };

describe("une pièce de message dans l'éditeur", () => {
  beforeEach(() => {
    getWopiFileNode.mockReset();
    downloadFileBlob.mockReset();
  });

  it('se dit en lecture, sous son nom et sa taille, sans chercher de nœud', async () => {
    const r = await infos.GET(new NextRequest(url()), params);
    const corps = await r.json();
    expect(corps).toMatchObject({ BaseFileName: 'rapport.docx', Size: 4096, UserCanWrite: false, ReadOnly: true, SupportsLocks: false, UserCanReview: true, Version: 'blob-7' });
    expect(getWopiFileNode).not.toHaveBeenCalled();
  });

  it('se sert depuis son blob, en pièce inerte', async () => {
    downloadFileBlob.mockResolvedValue(new Response('octets', { headers: { 'Content-Length': '6' } }));
    const r = await contenu.GET(new NextRequest(url('/contents')), params);
    expect(r.status).toBe(200);
    expect(downloadFileBlob).toHaveBeenCalledWith(expect.anything(), 'c1', 'blob-7', 'rapport.docx', piece.type);
    expect(r.headers.get('Content-Disposition')).toBe('attachment');
  });

  it("n'accepte aucune écriture", async () => {
    const r = await contenu.POST(new NextRequest(url('/contents'), { method: 'POST', body: 'x', headers: { 'X-WOPI-Override': 'PUT' } }), params);
    expect(r.status).toBe(403);
  });

  it("le laissez-passer d'une pièce n'ouvre pas un fichier", async () => {
    const autre = idWopi('c1', 'blob-7');
    const r = await infos.GET(new NextRequest(`https://az.mpstar.ma/api/wopi/files/${autre}?access_token=${token}`), { params: Promise.resolve({ fileId: autre }) });
    expect(r.status).toBe(401);
  });
});
