import { NextRequest, NextResponse } from 'next/server';
import { enregistrerLeDocument, estASoi, imagesDuDossier, leDocument, lesFiles, lireLeTexte } from '@/lib/lms/contenu';
import { leCreateur, refusDuContenu } from '@/lib/lms/contenu-route';
import { echec } from '@/lib/lms/reponses';
import { peutCorriger } from '@/lib/mur/copie-de-files';

/**
 * GET / PUT /api/lms/contenu/<id> — **un document** (0.32) : son texte et
 * les fichiers de son dossier ; l'enregistrer.
 */
type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const c = await leCreateur(request);
    if ('reponse' in c) return c.reponse;
    const f = await lesFiles(c.acteur);
    const d = leDocument(f, id);
    return NextResponse.json({
      ...d,
      // Seul le propriétaire écrit (12 oct.) : un document partagé s'ouvre en
      // lecture — sauf la copie du Mur, pour qui la corrige (0.61).
      ecriture: estASoi(f, id) || (await peutCorriger(c.acteur.adresse, id)),
      texte: await lireLeTexte(c.acteur, f, id),
      fichiers: imagesDuDossier(f, d.parentId).map((n) => ({ id: n.id, nom: n.name, type: n.type ?? '', blobId: n.blobId ?? null, taille: n.size ?? null }))
    });
  } catch (error) {
    return refusDuContenu(error) ?? echec(error);
  }
}

export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    if (typeof corps.texte !== 'string' || corps.texte.length > 500_000) return NextResponse.json({ error: 'texte_invalide' }, { status: 400 });
    const c = await leCreateur(request);
    if ('reponse' in c) return c.reponse;
    const f = await lesFiles(c.acteur);
    await enregistrerLeDocument(c.acteur, f, id, corps.texte, !estASoi(f, id) && (await peutCorriger(c.acteur.adresse, id)));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return refusDuContenu(error) ?? echec(error);
  }
}
