/**
 * GET — **le relevé en classeur** : une ligne par copie du paquet, la note
 * retenue et le barème, sans le détail de la correction. Le correcteur le
 * livre lui-même à l'administration.
 */
import { NextRequest, NextResponse } from 'next/server';
import writeExcelFile from 'write-excel-file/node';
import { sesCopies } from '@/lib/lms/copies-corrigees';
import { ouvrirLeReleve } from '@/lib/lms/copies-route';
import { feuilleDuReleve, nomDuReleve } from '@/lib/lms/releve-des-copies';
import { echec } from '@/lib/lms/reponses';

export const runtime = 'nodejs';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const r = await ouvrirLeReleve(request, id);
    if ('reponse' in r) return r.reponse;
    const copies = await sesCopies(r.acteur.base, id, r.correcteur.id);
    if (!copies.length) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const octets = await writeExcelFile([feuilleDuReleve(r.publication.titre, copies)] as never).toBuffer();
    return new NextResponse(new Uint8Array(octets), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${nomDuReleve(r.publication.titre, r.correcteur.nom)}"`,
        'Cache-Control': 'no-store'
      }
    });
  } catch (error) {
    return echec(error);
  }
}
