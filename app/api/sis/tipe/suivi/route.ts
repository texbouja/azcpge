/**
 * **Le suivi des élèves, au TIPE** (chantier 0.90, lots 6 et 7).
 *
 * GET : les cartes que ce compte regarde (`lib/sis/tipe-regard.ts`).
 * POST `{ geste }` :
 * - l'élève : `titre` `{ titre }`, `demander` `{ matiereId }`, `retirer_demande` ;
 * - la direction : `trancher` `{ demandeId, issue: acceptee|refusee }`.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { heureMuraleDuCentre } from '@/lib/sis/horloge';
import { ECRAN_DU_SUIVI, regardDuCompte } from '@/lib/sis/tipe-regard';
import { demander, ecrireLeTitre, lireLeSuivi, retirerLaDemande, trancher } from '@/lib/sis/tipe-suivi';
import { piecesDe } from '@/lib/sis/tipe-pieces';
import { suivreLesDeplacements } from '@/lib/sis/tipe-dossiers';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

const texte = (v: unknown) => (typeof v === 'string' ? v : '');

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN_DU_SUIVI, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const base = baseSis();
    const r = await regardDuCompte(base, verdict.garde);
    if (!r.regard) return NextResponse.json({ annee: r.annee, vue: null, classes: [], matieres: [], cartes: [], echeances: [] });
    const suivi = await lireLeSuivi(base, r.annee, r.regard);
    // L'heure du couloir, pour dire la prochaine échéance : jamais celle du navigateur.
    const maintenant = heureMuraleDuCentre(new Date(), (await lireLaConfiguration(base)).fuseau).replace('T', ' ');
    // L'élève voit ses pièces d'emblée : sa carte est seule.
    const pieces = r.vue === 'eleve' && r.moi ? await piecesDe(base, r.annee, r.moi, verdict.garde.adresse.split('@')[1] ?? '') : null;
    return NextResponse.json({
      ...suivi,
      maintenant,
      vue: r.vue,
      tranche: r.tranche,
      ecrit: r.vue === 'eleve' && verdict.garde.peut(ECRAN_DU_SUIVI, 'ecrire'),
      pieces
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : le suivi TIPE ne se lit pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN_DU_SUIVI, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const geste = texte(corps.geste);
  try {
    const base = baseSis();
    const r = await regardDuCompte(base, garde);
    const trace = (detail: string, objetId?: string) =>
      tracer({ sujet: garde.adresse, role: garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'tipe', objetId, detail });

    if (geste === 'trancher') {
      if (!r.tranche) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
      const issue = corps.issue === 'acceptee' ? 'acceptee' : 'refusee';
      const t = await trancher(base, r.annee, garde.adresse, texte(corps.demandeId), issue);
      if (!t.ok) return NextResponse.json({ error: t.error }, { status: 409 });
      await suivreLesDeplacements(base, r.annee, t.deplacements);
      await trace(`TIPE : demande ${issue}`, t.eleveId);
      return NextResponse.json({ ok: true });
    }

    // Le reste est le geste de l'élève, sur sa carte.
    if (r.vue !== 'eleve' || !r.moi || !garde.peut(ECRAN_DU_SUIVI, 'ecrire')) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    if (geste === 'titre') {
      await ecrireLeTitre(base, r.annee, r.moi, texte(corps.titre));
      await trace('TIPE : titre écrit', r.moi);
      return NextResponse.json({ ok: true });
    }
    if (geste === 'demander') {
      const d = await demander(base, r.annee, r.moi, texte(corps.matiereId));
      if (!d.ok) return NextResponse.json({ error: d.error }, { status: 409 });
      await trace(`TIPE : changement de matière demandé (${texte(corps.matiereId)})`, r.moi);
      return NextResponse.json({ id: d.id }, { status: 201 });
    }
    if (geste === 'retirer_demande') {
      await retirerLaDemande(base, r.annee, r.moi);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: 'geste_inconnu' }, { status: 400 });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : le geste du suivi TIPE a échoué', { geste, error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
