import { NextRequest, NextResponse } from 'next/server';
import { lireLaSource } from '@/lib/lms/conversion-bureautique';
import { droitsDesTaches } from '@/lib/mur/droits-des-taches';
import { downloadFileBlob } from '@/lib/wopi/files';

/**
 * GET /api/lms/conversion/source/<jeton> — **l'original qu'OnlyOffice
 * convertit** (0.50.2). Appelé par l'éditeur, de serveur à serveur, sans
 * session : le jeton, signé par le socle et valable dix minutes, désigne un
 * fichier et un seul.
 */
const INTROUVABLE = () => NextResponse.json({ error: 'Introuvable' }, { status: 404 });

export async function GET(_request: NextRequest, contexte: { params: Promise<{ jeton: string }> }) {
  const s = lireLaSource((await contexte.params).jeton);
  if (!s) return INTROUVABLE();
  const creds = await droitsDesTaches('lms:conversion');
  if (!creds) return INTROUVABLE();
  const r = await downloadFileBlob(creds, s.compte, s.blob, s.nom, s.type);
  if (!r.ok) return INTROUVABLE();
  return new NextResponse(r.body, {
    headers: { 'Content-Type': s.type || 'application/octet-stream', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
  });
}
