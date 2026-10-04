import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/admin/session';
import { getStalwartCredentials, type StalwartCredentials } from '@/lib/stalwart/credentials';
import { sessionSis } from '@/lib/sis/session';

/**
 * **La porte des modules du centre dans la console** (0.10.4, lot 5) — deux
 * portes, les deux exigées : la session de la console, et le rôle `admin`
 * dans le socle. L'administrateur applicatif seul ; la direction n'y entre
 * pas.
 */
export async function gardeAdminDuSocle(request: NextRequest): Promise<{ creds: StalwartCredentials } | { reponse: NextResponse }> {
  const auth = await requireAdminAuth(request);
  if ('error' in auth) return { reponse: auth.error };
  const creds = await getStalwartCredentials(request);
  if (!creds) return { reponse: NextResponse.json({ error: 'sans_session' }, { status: 400 }) };
  const session = await sessionSis(creds);
  if (!session.ok || !session.roles?.includes('admin')) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) };
  return { creds };
}
