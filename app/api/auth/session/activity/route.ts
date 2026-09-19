import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { encryptSession, decryptSession } from '@/lib/auth/crypto';
import { SESSION_COOKIE_MAX_AGE, sessionCookieName } from '@/lib/auth/session-cookie';
import { getCookieOptions } from '@/lib/oauth/cookie-config';

function getCookieOptionsSansDuree() {
  const { maxAge: _ignore, ...base } = getCookieOptions();
  return base;
}
import { sessionInactive, activiteARafraichir } from '@/lib/auth/session-idle';
import { MAX_ACCOUNT_SLOTS } from '@/lib/account-utils';

/**
 * POST /api/auth/session/activity - "someone is still there".
 *
 * The idle expiry can only be as good as the activity it can see, and today
 * the socle sees very little: the browser speaks JMAP straight to the mail
 * server, so reading mail for forty minutes touches this application not at
 * all. Counting only the requests that reach us would sign out people who are
 * working. Hence an explicit beat, sent by the tab when someone actually
 * interacts, and never on a timer alone - a tab left open must expire.
 *
 * It refreshes the timestamp and returns nothing else. In particular it does
 * NOT return the session: `PUT /api/auth/session` hands the password back to
 * the browser, which is fine for a restore and would be absurd every five
 * minutes.
 *
 * When the pass-through of 0.02.2 lands, the JMAP traffic itself becomes the
 * activity signal and this route can go.
 */
export async function POST(request: NextRequest) {
  const secFetchSite = request.headers.get('sec-fetch-site');
  const secFetchMode = request.headers.get('sec-fetch-mode');
  const secFetchDest = request.headers.get('sec-fetch-dest');
  if (secFetchSite !== 'same-origin' || secFetchMode !== 'cors' || secFetchDest !== 'empty') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const raw = request.nextUrl.searchParams.get('slot');
  const parsed = raw === null ? 0 : parseInt(raw, 10);
  const slot = Number.isNaN(parsed) || parsed < 0 || parsed >= MAX_ACCOUNT_SLOTS ? 0 : parsed;

  const cookieStore = await cookies();
  const cookieName = sessionCookieName(slot);
  const token = cookieStore.get(cookieName)?.value;

  if (!token) return NextResponse.json({ error: 'No session' }, { status: 401 });

  const credentials = decryptSession(token);
  if (!credentials) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

  // A beat arriving after the deadline does not revive anything: the session
  // expired while nobody was there, and that is precisely the point.
  if (sessionInactive(credentials.seen)) {
    cookieStore.delete(cookieName);
    return NextResponse.json({ error: 'Session expired', reason: 'idle' }, { status: 401 });
  }

  if (activiteARafraichir(credentials.seen)) {
    cookieStore.set(
      cookieName,
      encryptSession(credentials.serverUrl, credentials.username, credentials.password, {
        seen: Date.now(),
        persist: credentials.persist,
      }),
      // Le battement ne change pas la nature du cookie : un cookie de session
      // le reste, sinon un poste partagé deviendrait persistant au premier
      // geste de son utilisateur.
      credentials.persist === false
        ? getCookieOptionsSansDuree()
        : { ...getCookieOptions(), maxAge: SESSION_COOKIE_MAX_AGE }
    );
  }

  return NextResponse.json({ ok: true });
}
