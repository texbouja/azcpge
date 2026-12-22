/**
 * GET `?devoir=` — **les copies corrigées** (chantier 0.99, lot 4) : les
 * devoirs qui en ont, et les copies de l'un d'eux — celles du paquet du
 * correcteur, ou toutes pour la direction.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { ECRAN_DES_CORRECTIONS, lesCopies, regardDuCompte } from '@/lib/sis/corrections';
import { refusDesCorrections } from '@/lib/sis/corrections-reponses';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN_DES_CORRECTIONS, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const base = baseSis();
    const regard = await regardDuCompte(base, verdict.garde);
    const r = await lesCopies(base, regard, request.nextUrl.searchParams.get('devoir'));
    return NextResponse.json({ ...r, vue: regard.vue });
  } catch (error) {
    return refusDesCorrections(error);
  }
}
