/**
 * GET — **le fichier d'un modèle**, tel qu'il est dans le Drive (chantier
 * 0.97, lot 2) : la direction et la scolarité le téléchargent.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLeModele, TYPE_DOCX } from '@/lib/sis/recommandations-modeles';
import { ECRAN_DES_RECOMMANDATIONS as ECRAN, refusDesRecommandations } from '@/lib/sis/recommandations-reponses';
import { regardDuCompte } from '@/lib/sis/recommandations-lettres';

export const runtime = 'nodejs';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, ECRAN, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const { id } = await params;
  try {
    const r = await regardDuCompte(baseSis(), verdict.garde);
    if (r.vue !== 'direction' && r.vue !== 'scolarite') return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const m = await lireLeModele(baseSis(), verdict.garde.adresse.split('@')[1] ?? '', id);
    return new NextResponse(new Uint8Array(m.octets), {
      headers: {
        'Content-Type': TYPE_DOCX,
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(m.nom)}`,
        'Cache-Control': 'no-store'
      }
    });
  } catch (error) {
    return refusDesRecommandations(error);
  }
}
