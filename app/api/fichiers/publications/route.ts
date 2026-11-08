import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { lmsPublications } from '@/db/schema';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { tousLesNoeuds } from '@/lib/lms/fichiers';
import { compteDeSesFichiers } from '@/lib/lms/publications';
import { logger } from '@/lib/logger';

/**
 * GET /api/fichiers/publications — **les dossiers de qui regarde qui portent
 * une publication du LMS** (0.42, lot 9), et ceux qui les contiennent. *Files*
 * prévient avant de les supprimer : Stalwart n'a pas de corbeille, et la
 * publication quitte le LMS avec son dossier (FOUNDATIONS, 8 nov.).
 */
export async function GET(request: NextRequest) {
  const creds = await getStalwartCredentials(request);
  if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  try {
    const compte = await compteDeSesFichiers(creds);
    const siennes = await baseSis()
      .select({ dossier: lmsPublications.dossier })
      .from(lmsPublications)
      .where(and(eq(lmsPublications.compte, compte), eq(lmsPublications.auteur, creds.username.toLowerCase())));
    const dossiers = siennes.map((p) => p.dossier).filter((d): d is string => !!d);
    if (!dossiers.length) return NextResponse.json({ porteurs: [] }, { headers: { 'Cache-Control': 'no-store' } });
    const noeuds = await tousLesNoeuds(creds, compte);
    const parent = new Map(noeuds.map((n) => [n.id, n.parentId]));
    const porteurs = new Set<string>();
    for (const d of dossiers) for (let id: string | null | undefined = d; id && !porteurs.has(id); id = parent.get(id)) porteurs.add(id);
    return NextResponse.json({ porteurs: [...porteurs] }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    logger.warn('Fichiers : les dossiers des publications ne se lisent pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ porteurs: [] }, { headers: { 'Cache-Control': 'no-store' } });
  }
}
