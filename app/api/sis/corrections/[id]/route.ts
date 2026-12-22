/** PATCH `{ valeur }` — **le correcteur valide une note** (vide : revient à la proposition). */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { ECRAN_DES_CORRECTIONS, regardDuCompte, valider } from '@/lib/sis/corrections';
import { refusDesCorrections } from '@/lib/sis/corrections-reponses';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, ECRAN_DES_CORRECTIONS, 'valider', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const { id } = await params;
  const corps = (await request.json().catch(() => ({}))) as { valeur?: unknown };
  try {
    const base = baseSis();
    const valeur = await valider(base, await regardDuCompte(base, verdict.garde), id, corps.valeur ?? null);
    return NextResponse.json({ id, valeur });
  } catch (error) {
    return refusDesCorrections(error);
  }
}
