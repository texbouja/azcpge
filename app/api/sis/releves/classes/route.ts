/**
 * GET /api/sis/releves/classes — **les classes des relevés** (chantier
 * 0.04.10) : celles où l'on intervient, cours, colles ou simulations ;
 * toutes pour qui tient le temps. L'effectif est celui de l'année.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, count, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { inscriptions } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tientLeTemps } from '@/lib/sis/portee';
import { porteeDesReleves } from '@/lib/sis/portee-des-releves';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'classes', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const base = baseSis();
    const annee = anneeScolaire(jourDuCentre(new Date(), (await lireLaConfiguration(base)).fuseau));
    const portee = await porteeDesReleves(base, verdict.garde.adresse, tientLeTemps(verdict.garde), annee);
    const ids = portee.classes.map((c) => c.id);
    const effectifs = ids.length
      ? await base
          .select({ classeId: inscriptions.classeId, n: count() })
          .from(inscriptions)
          .where(and(inArray(inscriptions.classeId, ids), eq(inscriptions.annee, annee)))
          .groupBy(inscriptions.classeId)
      : [];
    const effectif = new Map(effectifs.map((e) => [e.classeId, e.n]));
    return NextResponse.json({
      classes: portee.classes.map((c) => ({ id: c.id, nom: c.nom, niveau: c.niveau, effectif: effectif.get(c.id) ?? 0, matieres: c.matieres }))
    });
  } catch (error) {
    logger.error('SIS : les classes des relevés ne se sont pas lues', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
