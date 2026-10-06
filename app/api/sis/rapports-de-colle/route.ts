/**
 * **Les rapports de colle, pour la direction** (chantier 0.22.2, lot 6) —
 * GET ?du&au&f=critere:valeur… : une carte par élève et par colle validée,
 * énoncé compris. Son droit à lui (`rapports_colles`, 0101) : la direction,
 * et `sisadmin`, qui voit pour corriger (FOUNDATIONS, décision 8 ; 0109).
 */
import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { trimestres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { LIMITE_ECRAN, lireLesFiltres, rapportsDeLaDirection } from '@/lib/sis/rapports-direction';
import { acteurDe } from '@/lib/lms/acces';
import { lireNoeuds } from '@/lib/lms/fichiers';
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

    const { valeurs, total, rapports } = await rapportsDeLaDirection(base, {
      du,
      au,
      filtres: lireLesFiltres(p.getAll('f')),
      maintenant: heureMuraleDuCentre(maintenant, fuseau),
      limite: LIMITE_ECRAN
    });
    // L'énoncé déposé se lit avec les droits de qui regarde.
    // Le fichier d'avant 0.22.9, et ceux du dépôt que l'énoncé inclut.
    const deposes = rapports.flatMap((r) => [...(r.enonce?.fichier ? [r.enonce.fichier] : []), ...(r.enonce?.inclus ?? []).map((f) => f.noeud)]);
    const acteur = deposes.length ? await acteurDe(request, verdict.garde) : null;
    const noeuds = acteur?.lmsId ? await lireNoeuds(acteur.creds, acteur.lmsId, deposes).catch(() => []) : [];
    return NextResponse.json({
      aujourdhui,
      trimestres: tri,
      lmsId: acteur?.lmsId ?? null,
      valeurs,
      total,
      limite: LIMITE_ECRAN,
      rapports: rapports.map((r) => {
        const n = r.enonce?.fichier ? noeuds.find((x) => x.id === r.enonce?.fichier) : undefined;
        // Les nœuds ne sortent pas : un blob lisible par qui regarde, ou rien.
        const inclus = (r.enonce?.inclus ?? []).map((f) => ({ nom: f.nom, type: f.type, blobId: noeuds.find((x) => x.id === f.noeud)?.blobId ?? null }));
        return { ...r, enonce: r.enonce && { ...r.enonce, fichier: null, blobId: n?.blobId ?? null, type: n?.type ?? null, inclus } };
      })
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : les rapports de colle ne se sont pas lus', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
