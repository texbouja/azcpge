import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { lmsAnnonces } from '@/db/schema';
import { droitsSurLAnnonce, lireLAnnonce } from '@/lib/lms/annonces';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';
import { tracer } from '@/lib/sis/trace';

type Contexte = { params: Promise<{ id: string }> };

/**
 * DELETE /api/lms/mur/:id — **l'auteur retire son annonce** (plan § 9.6) :
 * elle quitte le Flux, son fil avec. La ligne reste, datée de son retrait ;
 * le courrier parti, lui, ne se rattrape pas.
 */
export async function DELETE(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const annonce = await lireLAnnonce(mur.base, id);
    if (!annonce || !droitsSurLAnnonce(mur.lecteur, annonce).lire) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    if (!droitsSurLAnnonce(mur.lecteur, annonce).moderer) return NextResponse.json({ error: 'refuse' }, { status: 403 });
    await mur.base.update(lmsAnnonces).set({ retireeLe: new Date() }).where(eq(lmsAnnonces.id, id));
    await tracer({ sujet: mur.lecteur.adresse, role: mur.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'lms_annonce', objetId: id, detail: 'retiree' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
