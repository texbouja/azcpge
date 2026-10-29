import { NextRequest, NextResponse } from 'next/server';
import { deposerDansLeContenu, leDocument, lesFiles } from '@/lib/lms/contenu';
import { leCreateur, refusDuContenu } from '@/lib/lms/contenu-route';
import { echec } from '@/lib/lms/reponses';

/**
 * POST /api/lms/contenu/<id>/fichiers — **déposer des images à côté d'un
 * document** (0.32), dans son dossier : ce qu'il inclut par `![[nom]]`.
 * `multipart/form-data`, champ `fichiers`.
 */
const TYPES = /^(image\/(png|jpeg|webp|gif|svg\+xml)|application\/pdf)$/;
const POIDS_MAX = 20 * 1024 * 1024;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const c = await leCreateur(request);
    if ('reponse' in c) return c.reponse;
    const forme = await request.formData().catch(() => null);
    const recus = (forme?.getAll('fichiers') ?? []).filter((x): x is File => x instanceof File);
    if (!recus.length) return NextResponse.json({ error: 'sans_fichier' }, { status: 400 });
    if (recus.some((x) => !TYPES.test(x.type))) return NextResponse.json({ error: 'fichier_non_pris' }, { status: 400 });
    if (recus.reduce((s, x) => s + x.size, 0) > POIDS_MAX) return NextResponse.json({ error: 'trop_lourd' }, { status: 413 });
    const f = await lesFiles(c.acteur);
    const d = leDocument(f, id);
    const poses = [];
    for (const x of recus) {
      const n = await deposerDansLeContenu(c.acteur, f, d.parentId, { nom: x.name.slice(0, 200), type: x.type, octets: Buffer.from(await x.arrayBuffer()) });
      poses.push({ id: n.id, nom: n.name, type: n.type ?? '', blobId: n.blobId ?? null, taille: n.size ?? null });
    }
    return NextResponse.json({ fichiers: poses });
  } catch (error) {
    return refusDuContenu(error) ?? echec(error);
  }
}
