/**
 * GET `?quoi=pdf|docx|apercu` — **un fichier de la lettre** (chantier 0.97, lot 5).
 * Le PDF remis : l'élève (le sien), l'enseignant (le sien), la direction. Le
 * document Word, et l'aperçu PDF de la lettre courante, converti sans être
 * remis : l'enseignant et la direction seulement.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { apercuEnPdf, lireUnFichier, porteeSur, regardDuCompte } from '@/lib/sis/recommandations-lettres';
import { ECRAN_DES_RECOMMANDATIONS as ECRAN, refusDesRecommandations } from '@/lib/sis/recommandations-reponses';

export const runtime = 'nodejs';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, ECRAN, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const { id } = await params;
  const demande = request.nextUrl.searchParams.get('quoi');
  const quoi = demande === 'docx' || demande === 'apercu' ? demande : 'pdf';
  try {
    const base = baseSis();
    const r = await regardDuCompte(base, verdict.garde);
    const d = await porteeSur(base, r, id);
    const permis = d && (r.vue === 'direction' || r.vue === 'enseignant' || (r.vue === 'eleve' && quoi === 'pdf' && !!d.pdfNoeud));
    if (!permis) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const f = quoi === 'apercu' ? await apercuEnPdf(base, id) : await lireUnFichier(base, id, quoi);
    return new NextResponse(new Uint8Array(f.octets), {
      headers: { 'Content-Type': f.type, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.nom)}`, 'Cache-Control': 'no-store' }
    });
  } catch (error) {
    return refusDesRecommandations(error);
  }
}
