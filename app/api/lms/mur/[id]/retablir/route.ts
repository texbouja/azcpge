import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { lmsAnnonces } from '@/db/schema';
import { gestesSurLAnnonce, lireLAnnonce } from '@/lib/lms/annonces';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';
import { tracer } from '@/lib/sis/trace';

type Contexte = { params: Promise<{ id: string }> };

/**
 * POST /api/lms/mur/:id/retablir — **défaire un retrait** (chantier 0.96) :
 * l'annonce retirée revient au mur, telle qu'elle était. Qui pouvait la
 * retirer — son auteur, le superStaff — peut la rétablir.
 */
export async function POST(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const annonce = await lireLAnnonce(mur.base, id);
    if (!annonce?.retireeLe || !gestesSurLAnnonce(mur.lecteur, { ...annonce, retireeLe: null }).retirer) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    await mur.base.update(lmsAnnonces).set({ retireeLe: null }).where(eq(lmsAnnonces.id, id));
    await tracer({ sujet: mur.lecteur.adresse, role: mur.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'lms_annonce', objetId: id, detail: 'retablie' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
