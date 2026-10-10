import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { NaturesRefusees, ecrireLesNatures, lireLesNatures } from '@/lib/lms/natures';
import { echec } from '@/lib/lms/reponses';

/**
 * GET / PUT /api/lms/natures — **les natures des activités** (0.20.3).
 * Tout lecteur du LMS les lit : la modale et la barre en dépendent.
 * Superstaff et sisadmin@ les écrivent (Paramètres › Natures) ; pour les
 * autres, le PUT n'existe pas (404).
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    return NextResponse.json({ natures: await lireLesNatures(baseSis()) });
  } catch (error) {
    return echec(error);
  }
}

export async function PUT(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const roles = verdict.garde.session.roles;
  if (!roles.includes('admin') && !roles.includes('superStaff')) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
  try {
    const corps = (await request.json().catch(() => ({}))) as { natures?: unknown };
    const brutes = Array.isArray(corps.natures) ? (corps.natures as Array<Record<string, unknown>>) : [];
    if (brutes.length > 40) return NextResponse.json({ error: 'trop_de_natures' }, { status: 400 });
    const base = baseSis();
    await ecrireLesNatures(
      base,
      brutes.map((n) => ({
        id: typeof n.id === 'string' && n.id ? n.id : undefined,
        nom: typeof n.nom === 'string' ? n.nom : '',
        abrege: typeof n.abrege === 'string' ? n.abrege : null,
        couleur: typeof n.couleur === 'string' ? n.couleur : null
      }))
    );
    const natures = await lireLesNatures(base);
    await tracer({
      sujet: verdict.garde.adresse,
      role: roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'cohortes_natures',
      detail: natures.map((n) => n.nom).join(', ')
    });
    return NextResponse.json({ natures });
  } catch (error) {
    if (error instanceof NaturesRefusees) return NextResponse.json({ error: error.code, nom: error.nom }, { status: error.code === 'nature_utilisee' ? 409 : 400 });
    return echec(error);
  }
}
