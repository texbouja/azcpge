import { NextRequest, NextResponse } from 'next/server';
import { deposerDansLeContenu, lesFiles } from '@/lib/lms/contenu';
import { leCreateur, refusDuContenu } from '@/lib/lms/contenu-route';
import { echec } from '@/lib/lms/reponses';

/**
 * POST /api/lms/contenu/deposer — **un PDF du poste, dans `Contenu/`**
 * (chantier 0.36.2, lot 2) : ce qu'une proposition de sujet joint depuis le
 * disque, rangé comme un PDF qu'elle prendrait dans Files.
 * `multipart/form-data`, champ `fichier`.
 */
const POIDS_MAX = 20 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    const c = await leCreateur(request);
    if ('reponse' in c) return c.reponse;
    const forme = await request.formData().catch(() => null);
    const x = forme?.get('fichier');
    if (!(x instanceof File)) return NextResponse.json({ error: 'sans_fichier' }, { status: 400 });
    if (x.type !== 'application/pdf') return NextResponse.json({ error: 'fichier_non_pris' }, { status: 400 });
    if (x.size > POIDS_MAX) return NextResponse.json({ error: 'trop_lourd' }, { status: 413 });
    const f = await lesFiles(c.acteur);
    const n = await deposerDansLeContenu(c.acteur, f, f.racine, { nom: x.name.slice(0, 200), type: x.type, octets: Buffer.from(await x.arrayBuffer()) });
    return NextResponse.json({ id: n.id, nom: n.name });
  } catch (error) {
    return refusDuContenu(error) ?? echec(error);
  }
}
