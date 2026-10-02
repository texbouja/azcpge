import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { jourDuCentre } from '@/lib/sis/horloge';
import { CompositionRefusee } from '@/lib/sis/typst';
import { composerLeScan, formatDeLaPage, POIDS_MAX_PAGE } from '@/lib/scan/pdf';
import { logger } from '@/lib/logger';

/**
 * POST /api/scan/pdf — les pages d'un scan (PNG ou JPEG, `pages`), rendues en un PDF
 * (A4, ou ajusté à chaque capture si `ajuster=1`)
 * nommé `scan-AAAA-MM-JJ.pdf`, au jour du centre (chantier 0.27). Rien n'est
 * gardé : le PDF repart vers l'écran, qui le joint comme tout fichier.
 */
export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const { fuseau, scanPagesMax } = await lireLaConfiguration(baseSis());
  const formulaire = await request.formData().catch(() => null);
  const recues = (formulaire?.getAll('pages') ?? []).filter((p): p is File => p instanceof File);
  if (recues.length === 0) return NextResponse.json({ error: 'aucune_page' }, { status: 400 });
  if (recues.length > scanPagesMax) return NextResponse.json({ error: 'trop_de_pages', max: scanPagesMax }, { status: 400 });

  const pages: Array<{ octets: Buffer; format: 'jpg' | 'png' }> = [];
  for (const page of recues) {
    if (page.size > POIDS_MAX_PAGE) return NextResponse.json({ error: 'page_trop_lourde' }, { status: 413 });
    const octets = Buffer.from(await page.arrayBuffer());
    const format = formatDeLaPage(octets);
    if (!format) return NextResponse.json({ error: 'page_illisible' }, { status: 400 });
    pages.push({ octets, format });
  }

  try {
    // `ajuster` : chaque page prend la hauteur de sa capture.
    const pdf = await composerLeScan(pages, formulaire?.get('ajuster') === '1');
    const nom = `scan-${jourDuCentre(new Date(), fuseau)}.pdf`;
    return new NextResponse(new Uint8Array(pdf), {
      headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="${nom}"`, 'cache-control': 'no-store' },
    });
  } catch (erreur) {
    logger.warn('scan : le PDF n’a pas pu se composer', {
      error: erreur instanceof CompositionRefusee ? erreur.detail : erreur instanceof Error ? erreur.message : 'inconnu',
    });
    return NextResponse.json({ error: 'composition' }, { status: 500 });
  }
}
