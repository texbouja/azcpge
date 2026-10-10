import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { lmsDocumentsPublies, lmsPublications } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { acteurDe, peutLire, relationsDe } from '@/lib/lms/acces';
import { ouvrirLeDocument, type DocumentOuvert } from '@/lib/lms/documents-publies';

/**
 * **Un document publié, pour qui lit la publication** (0.32.5) : la
 * publication d'abord — hors de portée, introuvable (la règle du 404) —,
 * puis le lien, qui doit être le sien, puis le document, ouvert au nom de
 * l'auteur. Rien d'autre de ses Files ne passe par ici.
 */
export async function leDocumentLu(request: NextRequest, publicationId: string, lienId: string): Promise<{ ouvert: DocumentOuvert } | { reponse: NextResponse }> {
  const introuvable = { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) };
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return { reponse: verdict.reponse };
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) };
  const [pub] = await acteur.base.select().from(lmsPublications).where(eq(lmsPublications.id, publicationId)).limit(1);
  if (!pub) return introuvable;
  if (!peutLire(acteur, pub, await relationsDe(acteur.base, [publicationId]))) return introuvable;
  const [lien] = await acteur.base
    .select()
    .from(lmsDocumentsPublies)
    .where(and(eq(lmsDocumentsPublies.id, lienId), eq(lmsDocumentsPublies.publicationId, publicationId)))
    .limit(1);
  if (!lien) return introuvable;
  const ouvert = await ouvrirLeDocument(acteur, pub.auteur, lien.document);
  return ouvert ? { ouvert } : introuvable;
}
