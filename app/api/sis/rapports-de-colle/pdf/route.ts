/**
 * **L'impression des rapports de colle** (chantier 0.22.2, lot 7) —
 * GET ?du&au&nature&f=… : un PDF, un rapport par page, tous ceux que l'écran montre
 * sous la période et le filtre actifs. Au-delà de la borne, 413 : l'écran
 * demande de resserrer le filtre.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { natureDeColloscope } from '@/lib/sis/natures';
import { tracer } from '@/lib/sis/trace';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { pairesDuLecteur } from '@/lib/sis/rapports-portee';
import { LIMITE_IMPRESSION, lireLesFiltres, rapportsDeLaDirection } from '@/lib/sis/rapports-direction';
import { imprimerLesRapports } from '@/lib/sis/impression-rapports';
import { CompositionRefusee } from '@/lib/sis/typst';
import { acteurDe } from '@/lib/lms/acces';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'rapports_colles', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const p = request.nextUrl.searchParams;
    const du = p.get('du') ?? '';
    const au = p.get('au') ?? '';
    if (!JOUR.test(du) || !JOUR.test(au) || au < du) return NextResponse.json({ error: 'periode_invalide' }, { status: 400 });
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const nature = natureDeColloscope(p.get('nature'));
    // Le professeur : ses matières dans ses classes (0.04.10) ; le colleur sans classe, rien.
    const paires = await pairesDuLecteur(base, verdict.garde.adresse, verdict.garde.session.roles, anneeScolaire(jourDuCentre(new Date(), fuseau)));
    if (paires && !paires.length) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const { total, rapports } = await rapportsDeLaDirection(base, {
      paires,
      du,
      au,
      nature,
      filtres: lireLesFiltres(p.getAll('f')),
      maintenant: heureMuraleDuCentre(new Date(), fuseau),
      limite: LIMITE_IMPRESSION
    });
    if (total > LIMITE_IMPRESSION) return NextResponse.json({ error: 'trop_de_rapports', total, limite: LIMITE_IMPRESSION }, { status: 413 });
    if (!rapports.length) return NextResponse.json({ error: 'aucun_rapport' }, { status: 404 });

    // Les fichiers du dépôt se relisent avec les droits de qui imprime (0.22.9).
    const acteur = await acteurDe(request, verdict.garde);
    const pdf = await imprimerLesRapports(acteur, rapports);
    await tracer({ sujet: verdict.garde.adresse, role: verdict.garde.session.roles[0] ?? 'inconnu', genre: 'consultation', objet: 'rapports_de_colle', objetId: `${du}|${au}`, detail: `impression : ${rapports.length} rapport(s), ${nature}` });
    return new NextResponse(new Uint8Array(pdf), {
      headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="rapports-${nature === 'simulation' ? 'des-simulations' : 'de-colle'}-${du}-${au}.pdf"`, 'Cache-Control': 'no-store' }
    });
  } catch (error) {
    if (error instanceof CompositionRefusee) return NextResponse.json({ error: 'composition', refus: error.refus }, { status: 422 });
    logger.error('SIS : l’impression des rapports de colle a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
