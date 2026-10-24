/**
 * PUT /api/sis/simulations/programme — **qui passe un créneau, une
 * semaine** (chantier 0.33), décidé par le superstaff : un élève du niveau,
 * ou personne. La séance se pose, change ou se retire avec ; une séance dont
 * l'appel est fait ne change plus. Passé le samedi 14 h, le choix reste
 * possible : l'échéance n'est pas un gel (Sadik, 9 oct.).
 *
 * `?apercu=1` dit ce que l'élève a déjà à cette heure — une période
 * spéciale, un cours, une colle, un DS (0.03.3, lot 5) — sans rien écrire.
 */
import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { lundiDe } from '@/lib/sis/colles-dates';
import { affecter, colloscopeDuNiveau } from '@/lib/sis/simulations';
import { contexteDesSimulations, echecDesSimulations } from '@/lib/sis/simulations-route';

export async function PUT(request: NextRequest) {
  const verdict = await exigerEcran(request, 'colloscope', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const semaine = typeof corps.semaine === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(corps.semaine) ? corps.semaine : '';
    const creneauId = typeof corps.creneauId === 'string' ? corps.creneauId.slice(0, 100) : '';
    const eleveId = typeof corps.eleveId === 'string' && corps.eleveId ? corps.eleveId.slice(0, 100) : null;
    if (!semaine || lundiDe(semaine) !== semaine || !creneauId) return NextResponse.json({ error: 'requete_invalide' }, { status: 400 });
    const { base, annee, niveau } = await contexteDesSimulations(typeof corps.niveau === 'string' ? corps.niveau : null);
    if (!niveau || niveau !== corps.niveau) return NextResponse.json({ error: 'niveau_inconnu' }, { status: 400 });
    const apercu = request.nextUrl.searchParams.get('apercu') === '1';
    const vues = await base.transaction(async (tx) => {
      const colloscopeId = await colloscopeDuNiveau(tx, annee, niveau);
      if (!colloscopeId) throw new Error('Aucun calendrier des simulations pour ce niveau.');
      return affecter(tx, { annee, niveau, colloscopeId, creneauId, semaine, eleveId, par: verdict.garde.adresse, apercu });
    });
    if (apercu) {
      // Dans la forme de l'aperçu du temps : la même fenêtre le lit.
      const heure = (m: string) => m.slice(11, 16);
      return NextResponse.json({
        apercu: {
          classes: [],
          chevauchements: vues.map((v) => ({ classe: niveau, a: v.quoi, b: v.debut.length > 10 ? `${heure(v.debut)}–${heure(v.fin)}` : `${v.debut.slice(8, 10)}/${v.debut.slice(5, 7)} → ${v.fin.slice(8, 10)}/${v.fin.slice(5, 7)}`, nombre: 1, premier: (v.debut.length > 10 ? v.debut : `${semaine}`).slice(0, 10) })),
          confirmer: vues.length > 0
        }
      });
    }
    await tracer({
      sujet: verdict.garde.adresse,
      role: verdict.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'simulations',
      objetId: `${niveau}|${creneauId}|${semaine}`,
      detail: eleveId ? `élève ${eleveId}` : 'personne'
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echecDesSimulations(error);
  }
}
