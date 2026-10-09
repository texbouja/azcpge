/**
 * PUT / DELETE /api/sis/simulations/cartes — **la carte d'un enseignant**
 * (chantier 0.33) : sa matière et ses créneaux de simulation, dans le
 * calendrier d'un niveau. Un créneau qui change emmène ses séances à venir ;
 * un créneau retiré les emporte.
 */
import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { colleursDesMatieres, matieresDeColle } from '@/lib/sis/colloscope-en-base';
import { colloscopeDuNiveau, ecrireLaCarte, lireLaCarte, retirerLaCarte } from '@/lib/sis/simulations';
import { contexteDesSimulations, echecDesSimulations } from '@/lib/sis/simulations-route';

export async function PUT(request: NextRequest) {
  const verdict = await exigerEcran(request, 'colloscope', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const carte = lireLaCarte(corps);
    if (!carte) return NextResponse.json({ error: 'carte_invalide' }, { status: 400 });
    const { base, annee, niveau, mural } = await contexteDesSimulations(typeof corps.niveau === 'string' ? corps.niveau : null);
    if (!niveau || niveau !== corps.niveau) return NextResponse.json({ error: 'niveau_inconnu' }, { status: 400 });
    // L'enseignant enseigne la matière, comme un colleur de colle.
    const matieres = await matieresDeColle(base, annee);
    const enseignants = await colleursDesMatieres(base, new Set(matieres.map((m) => m.id)));
    if (!enseignants.some((e) => e.id === carte.enseignantId && e.matieres.includes(carte.matiereId))) {
      return NextResponse.json({ error: 'enseignant_hors_matiere' }, { status: 400 });
    }
    const ligneId = await base.transaction(async (tx) => {
      const colloscopeId = (await colloscopeDuNiveau(tx, annee, niveau, verdict.garde.adresse))!;
      return ecrireLaCarte(tx, colloscopeId, carte, mural);
    });
    await tracer({
      sujet: verdict.garde.adresse,
      role: verdict.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'simulations',
      objetId: `${niveau}|${ligneId}`,
      detail: `carte : ${carte.creneaux.length} créneau(x)`
    });
    return NextResponse.json({ ligneId });
  } catch (error) {
    return echecDesSimulations(error);
  }
}

export async function DELETE(request: NextRequest) {
  const verdict = await exigerEcran(request, 'colloscope', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  try {
    const p = request.nextUrl.searchParams;
    const { base, annee, niveau, mural } = await contexteDesSimulations(p.get('niveau'));
    const ligneId = p.get('ligne') ?? '';
    if (!niveau) return NextResponse.json({ error: 'niveau_inconnu' }, { status: 400 });
    const retiree = await base.transaction(async (tx) => {
      const colloscopeId = await colloscopeDuNiveau(tx, annee, niveau);
      return colloscopeId ? retirerLaCarte(tx, colloscopeId, ligneId, mural) : false;
    });
    if (!retiree) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    await tracer({ sujet: verdict.garde.adresse, role: verdict.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'simulations', objetId: `${niveau}|${ligneId}`, detail: 'carte retirée' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echecDesSimulations(error);
  }
}
