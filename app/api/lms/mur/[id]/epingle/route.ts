import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { lmsAnnonces } from '@/db/schema';
import { droitsSurLAnnonce, gestesSurLAnnonce, lireLAnnonce } from '@/lib/lms/annonces';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';
import { tracer } from '@/lib/sis/trace';

type Contexte = { params: Promise<{ id: string }> };

/**
 * PUT / DELETE /api/lms/mur/:id/epingle — **épingler une annonce, la
 * désépingler** (chantier 0.34.3) : le superStaff (`tenir_le_mur`). Épinglée,
 * elle passe en tête du mur ; le mur garde qui et quand.
 */
async function epingler(request: NextRequest, contexte: Contexte, oui: boolean) {
  const { id } = await contexte.params;
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const annonce = await lireLAnnonce(mur.base, id);
    if (!annonce || !droitsSurLAnnonce(mur.lecteur, annonce).lire) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    if (!gestesSurLAnnonce(mur.lecteur, annonce).epingler) return NextResponse.json({ error: 'refuse' }, { status: 403 });
    await mur.base
      .update(lmsAnnonces)
      .set(oui ? { epingleeLe: new Date(), epingleePar: mur.lecteur.adresse } : { epingleeLe: null, epingleePar: null })
      .where(eq(lmsAnnonces.id, id));
    await tracer({ sujet: mur.lecteur.adresse, role: mur.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'lms_annonce', objetId: id, detail: oui ? 'epinglee' : 'desepinglee' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}

export const PUT = (request: NextRequest, contexte: Contexte) => epingler(request, contexte, true);
export const DELETE = (request: NextRequest, contexte: Contexte) => epingler(request, contexte, false);
