import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';
import { ecrireLesNaturesDuTemps, lesNaturesDuTemps, NaturesRefusees, naturesUtilisees } from '@/lib/sis/natures-en-base';

/**
 * GET / PUT /api/sis/natures — **les types et les natures du temps**
 * (chantier 0.03.10). Qui lit l'emploi du temps les lit : les grilles, les
 * fenêtres, l'Agenda en tirent leurs listes et leurs mots. La direction
 * (superStaff) et sisadmin@ les écrivent (Paramètres › Types et natures) ;
 * pour les autres, le PUT n'existe pas (404). `?utilisees=1` dit lesquelles
 * une règle, une séance ou une période porte.
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'edt', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const base = baseSis();
    const natures = await lesNaturesDuTemps(base);
    if (request.nextUrl.searchParams.get('utilisees') !== '1') return NextResponse.json({ natures });
    const utilisees = await naturesUtilisees(base);
    return NextResponse.json({ natures: natures.map((n) => ({ ...n, utilisee: utilisees.has(n.id) })) });
  } catch (error) {
    logger.error('SIS : les natures ne se lisent pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function PUT(request: NextRequest) {
  const verdict = await exigerEcran(request, 'edt', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const roles = verdict.garde.session.roles;
  if (!roles.includes('admin') && !roles.includes('superStaff')) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
  try {
    const corps = (await request.json().catch(() => ({}))) as { natures?: unknown };
    const brutes = Array.isArray(corps.natures) ? (corps.natures as Array<Record<string, unknown>>) : [];
    const base = baseSis();
    await ecrireLesNaturesDuTemps(
      base,
      brutes.map((n) => ({
        id: typeof n.id === 'string' && n.id ? n.id : undefined,
        libelle: typeof n.libelle === 'string' ? n.libelle : '',
        libelleAgenda: typeof n.libelleAgenda === 'string' ? n.libelleAgenda : null,
        regle: n.regle === true,
        periode: n.periode === true,
        comportement: n.comportement === 'pose' || n.comportement === 'interrompt' ? n.comportement : 'rien',
        intervenant: n.intervenant === true
      })),
      verdict.garde.adresse
    );
    const natures = await lesNaturesDuTemps(base);
    await tracer({ sujet: verdict.garde.adresse, role: roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'natures_du_temps', detail: natures.map((n) => n.libelle).join(', ') });
    const utilisees = await naturesUtilisees(base);
    return NextResponse.json({ natures: natures.map((n) => ({ ...n, utilisee: utilisees.has(n.id) })) });
  } catch (error) {
    if (error instanceof NaturesRefusees) return NextResponse.json({ error: error.code, libelle: error.libelle }, { status: error.code === 'nature_utilisee' ? 409 : 400 });
    logger.error('SIS : les natures ne s’écrivent pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
