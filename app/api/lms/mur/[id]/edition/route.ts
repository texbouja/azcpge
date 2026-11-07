import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { lmsAnnonces, type EditionDAnnonce } from '@/db/schema';
import { droitsSurLAnnonce, gestesSurLAnnonce, lireLAnnonce } from '@/lib/lms/annonces';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';

/**
 * PUT /api/lms/mur/:id/edition — **la version en édition d'une annonce**
 * (0.34.7) : ce que son auteur réécrit, enregistré de lui-même, à part de ce
 * que lit son public ; *Publier* (`PATCH /api/lms/mur/:id`) la recopie et
 * la vide. À qui peut la modifier, et à lui seul ; incomplète comprise.
 */
type Contexte = { params: Promise<{ id: string }> };

const liste = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 2000) : []);

export async function PUT(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const annonce = await lireLAnnonce(mur.base, id);
    if (!annonce || !droitsSurLAnnonce(mur.lecteur, annonce).lire || !gestesSurLAnnonce(mur.lecteur, annonce).modifier)
      return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const edition: EditionDAnnonce = {
      titre: typeof corps.titre === 'string' ? corps.titre.slice(0, 200) : '',
      texte: typeof corps.texte === 'string' ? corps.texte.slice(0, 200_000) : '',
      classeIds: liste(corps.classeIds),
      eleves: liste(corps.eleves),
      matieres: liste(corps.matieres),
      professeurs: liste(corps.professeurs),
      enregistreeLe: new Date().toISOString()
    };
    await mur.base.update(lmsAnnonces).set({ edition }).where(eq(lmsAnnonces.id, id));
    return NextResponse.json({ ok: true, enregistreeLe: edition.enregistreeLe });
  } catch (error) {
    return echec(error);
  }
}
