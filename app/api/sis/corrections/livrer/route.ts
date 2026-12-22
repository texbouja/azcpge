/** POST `{ devoirId }` — **le correcteur livre son paquet** : ses notes validées entrent dans `notes`, à son nom. */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { ECRAN_DES_CORRECTIONS, livrer, regardDuCompte } from '@/lib/sis/corrections';
import { refusDesCorrections } from '@/lib/sis/corrections-reponses';

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN_DES_CORRECTIONS, 'valider', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const corps = (await request.json().catch(() => ({}))) as { devoirId?: unknown };
  const devoirId = typeof corps.devoirId === 'string' ? corps.devoirId : '';
  try {
    const base = baseSis();
    const r = await livrer(base, await regardDuCompte(base, verdict.garde), devoirId);
    if (r.livrees) {
      await tracer({ sujet: verdict.garde.adresse, role: verdict.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'note', objetId: devoirId, detail: `copies corrigées livrées : ${r.livrees}` });
    }
    return NextResponse.json(r);
  } catch (error) {
    return refusDesCorrections(error);
  }
}
