import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';
import { eq, inArray } from 'drizzle-orm';
import { periodes, periodesClasses } from '@/db/schema';
import { ecrireLesNaturesDuTemps, lesNaturesDuTemps, NaturesRefusees, naturesUtilisees } from '@/lib/sis/natures-en-base';
import { recalculerLesClasses } from '@/lib/sis/temps-en-base';
import { republierApres } from '@/lib/sis/republier-apres';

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
    const avant = new Map((await lesNaturesDuTemps(base)).map((n) => [n.id, n.comportement]));
    await ecrireLesNaturesDuTemps(
      base,
      brutes.map((n) => ({
        id: typeof n.id === 'string' && n.id ? n.id : undefined,
        libelle: typeof n.libelle === 'string' ? n.libelle : '',
        libelleAgenda: typeof n.libelleAgenda === 'string' ? n.libelleAgenda : null,
        regle: n.regle === true,
        periode: n.periode === true,
        comportement: n.comportement === 'pose' || n.comportement === 'interrompt' || n.comportement === 'remplace' ? n.comportement : 'rien',
        intervenant: n.intervenant === true
      })),
      verdict.garde.adresse
    );
    const natures = await lesNaturesDuTemps(base);
    // **Ce qu'une nature fait a changé** : les classes de ses périodes se recalculent sur leurs jours —
    // une période qui suspendait la journée la rend, une qui pose ses séances remplace sur ses heures.
    const changees = natures.filter((n) => avant.has(n.id) && avant.get(n.id) !== n.comportement).map((n) => n.id);
    if (changees.length) {
      const touchees = await base
        .select({ debut: periodes.debutLe, fin: periodes.finLe, classeId: periodesClasses.classeId })
        .from(periodes)
        .innerJoin(periodesClasses, eq(periodesClasses.periodeId, periodes.id))
        .where(inArray(periodes.type, changees));
      const parPeriode = new Map<string, { du: string; au: string; classes: Set<string> }>();
      for (const t of touchees) {
        const cle = `${t.debut}|${t.fin}`;
        (parPeriode.get(cle) ?? parPeriode.set(cle, { du: t.debut, au: t.fin, classes: new Set() }).get(cle)!).classes.add(t.classeId);
      }
      const recalculees: string[] = [];
      for (const p of parPeriode.values()) {
        await base.transaction((tx) => recalculerLesClasses(tx, [...p.classes], { du: p.du, au: p.au }));
        recalculees.push(...p.classes);
      }
      if (recalculees.length) await republierApres(request, [...new Set(recalculees)]);
    }
    await tracer({ sujet: verdict.garde.adresse, role: roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'natures_du_temps', detail: natures.map((n) => n.libelle).join(', ') });
    const utilisees = await naturesUtilisees(base);
    return NextResponse.json({ natures: natures.map((n) => ({ ...n, utilisee: utilisees.has(n.id) })) });
  } catch (error) {
    if (error instanceof NaturesRefusees) return NextResponse.json({ error: error.code, libelle: error.libelle }, { status: error.code === 'nature_utilisee' ? 409 : 400 });
    logger.error('SIS : les natures ne s’écrivent pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
