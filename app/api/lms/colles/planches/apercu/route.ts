import { NextRequest, NextResponse } from 'next/server';
import { colleurDuCreneau } from '@/lib/lms/planche-route';
import { enteteDeLEleve, laColle } from '@/lib/lms/planche';
import { lundiDe } from '@/lib/sis/colles-dates';
import { sourceDeLaPlanche } from '@/lib/sis/planche';
import { CompositionRefusee, composer } from '@/lib/sis/typst';
import { echec } from '@/lib/lms/reponses';

/**
 * POST /api/lms/colles/planches/apercu — **la planche d'un élève, composée**
 * (0.22, lot 6), à partir de ce que le colleur a sous les yeux, enregistré ou non :
 * en SVG d'une seule page pour l'aperçu à la frappe, en PDF paginé sur
 * demande. Rien ne s'écrit.
 *
 * Le texte riche arrive déjà en Markdown (le client le convertit, comme au
 * passage d'un mode à l'autre) : une seule chaîne de composition.
 */
const SOURCE_MAX = 200_000;

export async function POST(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const creneauId = typeof corps.creneauId === 'string' ? corps.creneauId : '';
    const eleveId = typeof corps.eleveId === 'string' ? corps.eleveId : '';
    const semaine = typeof corps.semaine === 'string' ? corps.semaine : '';
    const markdown = typeof corps.markdown === 'string' ? corps.markdown : '';
    const programme = typeof corps.programme === 'string' ? corps.programme.slice(0, 2_000).trim() || null : null;
    const format = corps.format === 'pdf' ? 'pdf' : 'svg';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(semaine) || lundiDe(semaine) !== semaine) return NextResponse.json({ error: 'semaine_invalide' }, { status: 400 });
    if (markdown.length > SOURCE_MAX) return NextResponse.json({ error: 'planche_trop_longue' }, { status: 400 });

    const c = await colleurDuCreneau(request, creneauId);
    if ('reponse' in c) return c.reponse;
    const colle = await laColle(c.acteur.base, creneauId, semaine);
    const entete = colle && enteteDeLEleve(colle, eleveId, programme);
    if (!entete) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

    try {
      const octets = await composer(sourceDeLaPlanche(entete, markdown, format === 'svg'), format);
      return new NextResponse(new Uint8Array(octets), {
        headers: {
          'Content-Type': format === 'pdf' ? 'application/pdf' : 'image/svg+xml',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff'
        }
      });
    } catch (e) {
      if (!(e instanceof CompositionRefusee)) throw e;
      // Ce que Typst dit, en une ligne : la donnée qui permet de corriger.
      const ligne = e.detail.split('\n').find((l) => l.startsWith('error:')) ?? e.refus;
      return NextResponse.json({ error: 'composition', detail: ligne.replace(/^error:\s*/, '') }, { status: 422 });
    }
  } catch (error) {
    return echec(error);
  }
}
