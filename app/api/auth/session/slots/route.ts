import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { sessionCookieName } from '@/lib/auth/session-cookie';
import { MAX_ACCOUNT_SLOTS } from '@/lib/account-utils';

/**
 * GET /api/auth/session/slots - which cookie slots currently hold a session.
 *
 * Two restore paths in the auth store predate multi-account support and
 * assumed slot 0. An account signed in as the second one lives in slot 1, so
 * the restore asked for a cookie that was not there, read "no session", and
 * bounced a perfectly live session to the login screen.
 *
 * Knowing *which* slots exist is the missing piece, and it is not a secret:
 * the answer is a list of small integers. It says nothing about who is signed
 * in, on what server, or with which credential - reading a slot still
 * requires the cookie, which is httpOnly.
 *
 * Same Sec-Fetch shield as the rest of the session routes: browsers set those
 * headers themselves and scripts cannot forge them, so a cross-site page
 * cannot even enumerate the slots.
 */
export async function GET(request: NextRequest) {
  const secFetchSite = request.headers.get('sec-fetch-site');
  const secFetchMode = request.headers.get('sec-fetch-mode');
  const secFetchDest = request.headers.get('sec-fetch-dest');
  if (secFetchSite !== 'same-origin' || secFetchMode !== 'cors' || secFetchDest !== 'empty') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const cookieStore = await cookies();
  const slots: number[] = [];

  for (let slot = 0; slot < MAX_ACCOUNT_SLOTS; slot++) {
    if (cookieStore.get(sessionCookieName(slot))?.value) {
      slots.push(slot);
    }
  }

  return NextResponse.json(
    { slots },
    { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
  );
}
