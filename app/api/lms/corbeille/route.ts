import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { acteurDe } from '@/lib/lms/acces';
import { corbeilleDe, JOURS_DE_CORBEILLE } from '@/lib/lms/corbeille';
import { echec } from '@/lib/lms/reponses';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';

/** GET /api/lms/corbeille — **la corbeille de qui demande** (0.42, lot 8) : ses publications supprimées, et leur terme. */
export async function GET(request: NextRequest) {
  try {
    const verdict = await exigerEcran(request, 'lms', 'publier', 'ecriture');
    if (!verdict.ok) return verdict.reponse;
    const acteur = await acteurDe(request, verdict.garde);
    if (!acteur) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    const [lignes, { fuseau }] = await Promise.all([corbeilleDe(acteur.base, acteur.adresse), lireLaConfiguration(acteur.base)]);
    // En heure murale du centre : l'écran les montre telles quelles.
    return NextResponse.json(
      {
        publications: lignes.map((l) => ({
          id: l.id,
          titre: l.titre,
          espace: l.espace,
          supprimeeLe: heureMuraleDuCentre(l.supprimeeLe, fuseau),
          expireLe: heureMuraleDuCentre(new Date(l.supprimeeLe.getTime() + JOURS_DE_CORBEILLE * 86_400_000), fuseau)
        }))
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    return echec(error);
  }
}
