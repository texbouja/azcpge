/**
 * GET /api/sis/releves/eleves/[personneId] — **la carte d'un élève** (chantier
 * 0.04.10), celle de *Relevés de l'écrit › Par élève*, pour la fenêtre que
 * *Mes colles* et *Mes simulations* ouvrent sur son nom. Même lecture, même
 * portée : la fiche de sa classe, réduite à lui.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { inscriptions } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { chargerLesFichesDeClasse } from '@/lib/sis/classe-fiches';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest, ctx: { params: Promise<{ personneId: string }> }) {
  const verdict = await exigerEcran(request, 'classes', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const { personneId } = await ctx.params;
  try {
    const base = baseSis();
    const annee = anneeScolaire(jourDuCentre(new Date(), (await lireLaConfiguration(base)).fuseau));
    const [inscription] = await base
      .select({ classeId: inscriptions.classeId })
      .from(inscriptions)
      .where(and(eq(inscriptions.personneId, personneId), eq(inscriptions.annee, annee)))
      .limit(1);
    if (!inscription) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const chargement = await chargerLesFichesDeClasse(base, { classeId: inscription.classeId, garde: verdict.garde });
    const fiche = chargement.ok ? chargement.fiches.find((f) => f.personneId === personneId) : undefined;
    // Hors de sa portée, l'élève n'existe pas pour lui : le refus ne dit pas ce qui existe.
    if (!chargement.ok || !fiche) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    return NextResponse.json({ classe: chargement.classe, niveau: chargement.niveau, filiere: chargement.filiere, grilles: chargement.grilles, fiche });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : la carte de l’élève ne s’est pas lue', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
