import { NextRequest, NextResponse } from 'next/server';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { getWopiActions, getWopiClientUrl } from '@/lib/wopi/discovery';
import { identiteDuSocle } from '@/lib/identite/mode';
import { droitsDuPorteur, porteurDeLaSession } from '@/lib/wopi/porteur';

/**
 * GET /api/wopi/status
 *
 * Tells the Files UI whether a WOPI document editor is configured and which
 * file extensions it can edit/view (#425). Session-authenticated; the WOPI
 * client URL itself stays server-side.
 */
export async function GET(request: NextRequest) {
  const creds = await getStalwartCredentials(request);
  if (!creds) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  // L'éditeur n'est qu'aux rôles qui l'ont (0.50) : aux autres, Files ne le
  // montre pas. Une publication l'ouvre en lecture à tout lecteur (6 nov.).
  if (identiteDuSocle()) {
    const porteur = await porteurDeLaSession(request.headers);
    if (!porteur || !droitsDuPorteur(porteur, false).bureautique) {
      return NextResponse.json({ enabled: false, editExtensions: [], viewExtensions: [] });
    }
  }

  const clientUrl = await getWopiClientUrl();
  if (!clientUrl) {
    return NextResponse.json({ enabled: false, editExtensions: [], viewExtensions: [] });
  }

  const actions = await getWopiActions();
  if (!actions) {
    return NextResponse.json({ enabled: false, editExtensions: [], viewExtensions: [] });
  }

  return NextResponse.json({
    enabled: true,
    editExtensions: Object.keys(actions.edit),
    viewExtensions: Object.keys(actions.view),
    // Ce que *Nouveau document* propose (0.50, lot 6).
    newExtensions: ['docx', 'xlsx', 'pptx'].filter((e) => actions.editnew[e]),
  });
}
