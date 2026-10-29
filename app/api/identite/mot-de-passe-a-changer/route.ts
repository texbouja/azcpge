import { NextRequest, NextResponse } from 'next/server';
import { identite } from '@/lib/identite/auth';
import { estAChanger } from '@/lib/identite/mot-de-passe-a-changer';

/**
 * GET — **ce compte doit-il changer son mot de passe ?** (chantier 0.15.7)
 * `{ aChanger }`. *Voir comme* n'est jamais conduit : l'admin regarde, il
 * ne change pas le mot de passe d'un autre.
 */
export async function GET(request: NextRequest) {
  const session = await identite().api.getSession({ headers: request.headers }).catch(() => null);
  if (!session) return NextResponse.json({ aChanger: false });
  if ((session.session as { impersonatedBy?: string | null }).impersonatedBy) return NextResponse.json({ aChanger: false });
  const aChanger = await estAChanger(session.user.id).catch(() => false);
  return NextResponse.json({ aChanger }, { headers: { 'cache-control': 'no-store' } });
}
