import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { ecrireLesEncadres, lireLesEncadres } from '@/lib/lms/encadres-en-base';
import { echec } from '@/lib/lms/reponses';

/**
 * GET / PUT /api/lms/encadres — **les types d'encadré du centre** (0.32.2).
 * Tout lecteur du LMS les lit : la visionneuse en dépend. Seule
 * l'administration les écrit (Paramètres › Encadrés) ; pour les autres, le
 * PUT n'existe pas (404).
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    return NextResponse.json({ types: await lireLesEncadres(baseSis()) });
  } catch (error) {
    return echec(error);
  }
}

export async function PUT(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  if (!verdict.garde.session.roles.includes('admin')) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    if (!Array.isArray(corps.types) || corps.types.length > 100) return NextResponse.json({ error: 'types_invalides' }, { status: 400 });
    const types = await ecrireLesEncadres(baseSis(), corps.types, verdict.garde.adresse);
    await tracer({
      sujet: verdict.garde.adresse,
      role: verdict.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'encadres',
      objetId: 'centre',
      detail: `${types.length} type(s), dont ${types.filter((t) => !t.integre).length} du centre`
    });
    return NextResponse.json({ types });
  } catch (error) {
    return echec(error);
  }
}
