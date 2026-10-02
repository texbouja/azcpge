import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLaConfiguration } from '@/lib/sis/configuration';

/** GET /api/scan — ce que le scanner doit savoir du centre : ses pages au plus (0.27). */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const { scanPagesMax } = await lireLaConfiguration(baseSis());
  return NextResponse.json({ pagesMax: scanPagesMax });
}
