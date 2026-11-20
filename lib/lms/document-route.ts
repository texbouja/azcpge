import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { lmsDocumentsPublies, lmsPublications } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { acteurDe, peutLire, relationsDe, voitLesSolutions } from '@/lib/lms/acces';
import { ouvrirLeDocument, type DocumentOuvert } from '@/lib/lms/documents-publies';

/**
 * **Un document publié, pour qui lit la publication** (0.32.5) : la
 * publication d'abord — hors de portée, introuvable (la règle du 404) —,
 * puis le lien, qui doit être le sien, puis le document, ouvert au nom de
 * l'auteur. Rien d'autre de ses Files ne passe par ici.
 *
 * **Les solutions** (0194) : qui la modifie les lit toujours ; les autres,
 * quand la publication les montre. Sinon le texte servi n'en porte rien.
 */
export async function leDocumentLu(request: NextRequest, publicationId: string, lienId: string): Promise<{ ouvert: DocumentOuvert; solutions: boolean } | { reponse: NextResponse }> {
  const introuvable = { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) };
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return { reponse: verdict.reponse };
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) };
  const [pub] = await acteur.base.select().from(lmsPublications).where(eq(lmsPublications.id, publicationId)).limit(1);
  if (!pub) return introuvable;
  const relations = await relationsDe(acteur.base, [publicationId]);
  if (!peutLire(acteur, pub, relations)) return introuvable;
  const [lien] = await acteur.base
    .select()
    .from(lmsDocumentsPublies)
    .where(and(eq(lmsDocumentsPublies.id, lienId), eq(lmsDocumentsPublies.publicationId, publicationId)))
    .limit(1);
  if (!lien) return introuvable;
  const ouvert = await ouvrirLeDocument(acteur, pub.auteur, lien.document);
  const solutions = voitLesSolutions(acteur, pub, relations);
  return ouvert ? { ouvert, solutions } : introuvable;
}
