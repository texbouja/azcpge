/**
 * **Les rapports de colle, pour la direction** (chantier 0.22.2, lot 6) —
 * GET ?du&au&nature&f=critere:valeur… : une carte par élève et par colle
 * validée — ou par simulation (0.33.1),
 * énoncé compris. Son droit à lui (`rapports_colles`, 0101) : la direction,
 * et `sisadmin`, qui voit pour corriger (FOUNDATIONS, décision 8 ; 0109).
 */
import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { trimestres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { pairesDuLecteur } from '@/lib/sis/rapports-portee';
import { natureDeColloscope } from '@/lib/sis/natures';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { LIMITE_ECRAN, lireLesFiltres, rapportsDeLaDirection } from '@/lib/sis/rapports-direction';
import { logger } from '@/lib/logger';

const JOUR = /^\d{4}-\d{2}-\d{2}$/;
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'rapports_colles', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const maintenant = new Date();
    const aujourdhui = jourDuCentre(maintenant, fuseau);
    const p = request.nextUrl.searchParams;
    const lesTrimestres = await base
      .select({ rang: trimestres.rang, debut: trimestres.debut, fin: trimestres.fin })
      .from(trimestres)
      .where(eq(trimestres.annee, anneeScolaire(aujourdhui)))
      .orderBy(asc(trimestres.rang));
    const tri = lesTrimestres.map((t) => ({ rang: t.rang, debut: String(t.debut).slice(0, 10), fin: String(t.fin).slice(0, 10) }));
    const du = p.get('du') ?? '';
    const au = p.get('au') ?? '';
    // Sans période : l'écran la calcule du jour du centre, puis demande.
    if (!JOUR.test(du) || !JOUR.test(au) || au < du) return NextResponse.json({ aujourdhui, trimestres: tri, lmsId: null, valeurs: [], total: 0, rapports: [] });

    // Le professeur : ses matières dans ses classes (0.04.10) ; le colleur sans classe, rien.
    const paires = await pairesDuLecteur(base, verdict.garde.adresse, verdict.garde.session.roles, anneeScolaire(aujourdhui));
    if (paires && !paires.length) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const { valeurs, total, rapports } = await rapportsDeLaDirection(base, {
      paires,
      du,
      au,
      nature: natureDeColloscope(p.get('nature')),
      filtres: lireLesFiltres(p.getAll('f')),
      maintenant: heureMuraleDuCentre(maintenant, fuseau),
      limite: LIMITE_ECRAN
    });
    // Les fichiers de l'énoncé, tels que l'élève les a reçus (0.22.13).
    const adresse = (r: { id: string }, nom: string) => `/api/sis/rapports-de-colle/enonce?rapport=${encodeURIComponent(r.id)}&nom=${encodeURIComponent(nom)}`;
    return NextResponse.json({
      aujourdhui,
      trimestres: tri,
      lmsId: null,
      valeurs,
      total,
      limite: LIMITE_ECRAN,
      rapports: rapports.map((r) => {
        // Les nœuds ne sortent pas : une adresse du socle, rien d'autre.
        const inclus = (r.enonce?.inclus ?? []).map((f) => ({ nom: f.nom, type: f.type, adresse: adresse(r, f.nom) }));
        return { ...r, enonce: r.enonce && { ...r.enonce, inclus } };
      })
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : les rapports de colle ne se sont pas lus', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
