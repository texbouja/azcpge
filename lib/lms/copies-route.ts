/**
 * **Qui tient un relevé de copies** (chantier 0.99, lot 5) : un lecteur de
 * la publication, et pour les copies dont il est le correcteur. La
 * publication vit en Espaces communs, que seuls les professeurs du niveau
 * lisent : la règle de lecture du LMS suffit à en écarter les autres.
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { lmsPublications } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { acteurDe, peutLire, relationsDe, type Acteur } from '@/lib/lms/acces';
import { personneDe } from '@/lib/lms/copies-corrigees';

export type ReleveOuvert = { acteur: Acteur; publication: { id: string; titre: string }; correcteur: { id: string; nom: string } };

export async function ouvrirLeReleve(request: NextRequest, id: string): Promise<{ reponse: NextResponse } | ReleveOuvert> {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return { reponse: verdict.reponse };
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) };
  const introuvable = { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) };
  const [pub] = await acteur.base.select().from(lmsPublications).where(eq(lmsPublications.id, id)).limit(1);
  if (!pub || !peutLire(acteur, pub, await relationsDe(acteur.base, [id]))) return introuvable;
  const correcteur = await personneDe(acteur.base, acteur.adresse);
  if (!correcteur) return introuvable;
  return { acteur, publication: { id: pub.id, titre: pub.titre }, correcteur };
}
