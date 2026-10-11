import { NextRequest, NextResponse } from 'next/server';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { FichiersIntrouvables, lesFichiersMontres } from '@/lib/files/montres';
import { fichiersAImporter, lireLesFormats, TAILLE_MAX } from '@/lib/files/a-importer';
import { logger } from '@/lib/logger';
import { baseSis } from '@/db/client';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';

/**
 * GET /api/fichiers/a-importer?formats=xlsx,csv — **Depuis Fichiers**
 * (chantier 0.13.3) : ce que *Files* montre à qui demande, dans les formats
 * qu'un import sait lire, le plus récent en tête. Tout compte de la
 * plateforme : on n'y voit que ce que *Files* lui montre déjà.
 */
export async function GET(request: NextRequest) {
  const creds = await getStalwartCredentials(request);
  if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  const formats = lireLesFormats(request.nextUrl.searchParams.get('formats'));
  if (!formats.length) return NextResponse.json({ error: 'formats_manquants' }, { status: 400 });
  try {
    const [f, { fuseau }] = await Promise.all([lesFichiersMontres(creds), lireLaConfiguration(baseSis())]);
    // L'heure se dit au fuseau du centre, calculée ici (AGENTS.md, « Heures »).
    const fichiers = fichiersAImporter(f, formats).map((x) => ({ ...x, modifieMural: x.modifie ? heureMuraleDuCentre(new Date(x.modifie), fuseau) : null }));
    return NextResponse.json({ fichiers, tailleMax: TAILLE_MAX });
  } catch (error) {
    if (error instanceof FichiersIntrouvables) return NextResponse.json({ fichiers: [], tailleMax: TAILLE_MAX });
    logger.error('Fichiers : la liste à importer ne se lit pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
