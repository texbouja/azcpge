import { retablirLeQuiz } from '@/lib/lms/quiz-publie';
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { lmsPieces, lmsPublications } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { acteurDe, contexteDe } from '@/lib/lms/acces';
import { RetablissementRefuse, retablir } from '@/lib/lms/corbeille';
import { modifier } from '@/lib/lms/fichiers';
import { appliquerLePartage, estVisible, partageDe } from '@/lib/lms/publications';
import { echec } from '@/lib/lms/reponses';

type Contexte = { params: Promise<{ id: string }> };

/**
 * POST /api/lms/corbeille/:id — **rétablir** une publication de sa corbeille
 * (0.42, lot 8), à son auteur : ses lignes reviennent telles qu'elles
 * étaient, son dossier reprend son partage, ses pièces le leur. Personne
 * n'est prévenu une seconde fois.
 */
export async function POST(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const verdict = await exigerEcran(request, 'lms', 'publier', 'ecriture');
    if (!verdict.ok) return verdict.reponse;
    const acteur = await acteurDe(request, verdict.garde);
    if (!acteur) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    try {
      await retablir(acteur.base, id, acteur.adresse, new Date());
      await retablirLeQuiz(acteur.base, id);
    } catch (error) {
      if (error instanceof RetablissementRefuse) return NextResponse.json({ error: error.code }, { status: error.code === 'expiree' ? 410 : 404 });
      throw error;
    }
    const ctx = contexteDe(acteur);
    const [pub] = await acteur.base.select().from(lmsPublications).where(eq(lmsPublications.id, id)).limit(1);
    if (pub?.dossier) {
      await appliquerLePartage(ctx, id, estVisible(pub));
      const pieces = await acteur.base.select({ noeud: lmsPieces.noeud }).from(lmsPieces).where(eq(lmsPieces.publicationId, id));
      if (pieces.length) {
        const { shareWith } = await partageDe(ctx, pub, false);
        await modifier(ctx.creds, ctx.lmsId, Object.fromEntries(pieces.map((p) => [p.noeud, { shareWith }])));
      }
    }
    await tracer({ sujet: acteur.adresse, role: verdict.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'lms_publication', objetId: id, detail: 'rétablie de la corbeille' });
    return NextResponse.json({ id });
  } catch (error) {
    return echec(error);
  }
}
