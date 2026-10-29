import { NextRequest, NextResponse } from 'next/server';
import { enAssistance } from '@/lib/identite/en-assistance';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';

/**
 * Le compte de qui demande, pour ses propres notifications. Les réglages
 * personnels restent fermés en assistance (0.16) : on n'inscrit pas le
 * navigateur de l'admin au nom de la personne regardée.
 */
export async function compteDeLaSession(request: NextRequest): Promise<{ adresse: string } | { reponse: NextResponse }> {
  const creds = await getStalwartCredentials(request);
  if (!creds) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) };
  if (await enAssistance(request.headers)) return { reponse: NextResponse.json({ error: 'assistance' }, { status: 403 }) };
  return { adresse: creds.username.trim().toLowerCase() };
}
