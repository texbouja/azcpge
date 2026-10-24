import { NextRequest, NextResponse } from 'next/server';
import { colleurDuCreneau } from '@/lib/lms/planche-route';
import { lesPlanches } from '@/lib/lms/planche';
import { texteDeLaPlanche } from '@/lib/lms/enonces';
import { depotsDeLaSeance } from '@/lib/lms/depot';
import { lireNoeuds } from '@/lib/lms/fichiers';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/colles/planches/enonces?creneau&semaine&eleve — **la planche
 * enregistrée d'un élève, à lire pendant qu'on l'évalue** (0.22, lot 7.2 ;
 * en HTML depuis 0.19) : son texte en Markdown, et le dépôt de la séance où
 * ses inclusions se lisent. Le navigateur la rend à la largeur de la carte
 * (`PlancheHtml`) ; Typst ne compose plus l'écran. Au colleur du créneau
 * seul ; sans planche, rien (404).
 */
export async function GET(request: NextRequest) {
  try {
    const p = request.nextUrl.searchParams;
    const creneauId = p.get('creneau') ?? '';
    const semaine = p.get('semaine') ?? '';
    const c = await colleurDuCreneau(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;
    const { acteur } = c;
    const [{ planches }, depots] = await Promise.all([lesPlanches(acteur.base, creneauId, semaine), depotsDeLaSeance(acteur.base, creneauId, semaine)]);
    const planche = planches.find((x) => x.eleveId === (p.get('eleve') ?? ''));
    const texte = planche ? texteDeLaPlanche(planche) : '';
    if (!texte.trim()) return NextResponse.json({ error: 'sans_planche' }, { status: 404 });
    const noeuds = depots.length && acteur.lmsId ? await lireNoeuds(acteur.creds, acteur.lmsId, depots.map((d) => d.noeud)).catch(() => []) : [];
    return NextResponse.json(
      {
        texte,
        depots: depots.map((d) => ({ id: d.id, nom: d.nom, type: d.type, blobId: noeuds.find((n) => n.id === d.noeud)?.blobId ?? null })),
        lmsId: acteur.lmsId
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    return echec(error);
  }
}
