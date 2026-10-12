import { NextRequest, NextResponse } from 'next/server';
import { BANQUE, creerLeDocument, documentsDe, estASoi, lesFiles, sousDossier } from '@/lib/lms/contenu';
import { leCreateur, refusDuContenu } from '@/lib/lms/contenu-route';
import { echec } from '@/lib/lms/reponses';

/**
 * GET / POST /api/lms/contenu — **les documents de qui demande** (0.32) :
 * les `.md` de son dossier `Contenu/`. Le POST en crée un, vide ou non, à la
 * racine de `Contenu/` ou dans `Banque/`.
 */
export async function GET(request: NextRequest) {
  try {
    const c = await leCreateur(request);
    if ('reponse' in c) return c.reponse;
    const f = await lesFiles(c.acteur);
    return NextResponse.json({ documents: documentsDe(f) });
  } catch (error) {
    return refusDuContenu(error) ?? echec(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const nom = typeof corps.nom === 'string' ? corps.nom.slice(0, 120) : '';
    const texte = typeof corps.texte === 'string' ? corps.texte : '';
    if (texte.length > 500_000) return NextResponse.json({ error: 'trop_long' }, { status: 400 });
    const c = await leCreateur(request);
    if ('reponse' in c) return c.reponse;
    const f = await lesFiles(c.acteur);
    // Un document neuf naît à côté d'un autre (0.32.9) — `aCoteDe` —, sinon dans `Contenu/` ; ou dans la banque.
    const voisin = typeof corps.aCoteDe === 'string' ? documentsDe(f).find((d) => d.id === corps.aCoteDe) : undefined;
    // À côté d'un document partagé, non : on n'écrit que chez soi (12 oct.) — il naît dans `Contenu/`.
    const aCote = voisin && estASoi(f, voisin.id) ? voisin.parentId : undefined;
    const parent = corps.dans === 'banque' ? await sousDossier(c.acteur, f, BANQUE) : aCote ?? f.racine;
    return NextResponse.json(await creerLeDocument(c.acteur, f, parent, nom, texte));
  } catch (error) {
    return refusDuContenu(error) ?? echec(error);
  }
}
