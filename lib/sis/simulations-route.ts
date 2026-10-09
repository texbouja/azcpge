import { NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { SimulationRefusee, niveauxDeLAnnee } from '@/lib/sis/simulations';
import { logger } from '@/lib/logger';

/** Le contexte des routes des simulations (0.33) : l'année, l'heure murale, le niveau demandé s'il existe. */
export async function contexteDesSimulations(niveauDemande: string | null) {
  const base = baseSis();
  const { fuseau } = await lireLaConfiguration(base);
  const maintenant = new Date();
  const aujourdhui = jourDuCentre(maintenant, fuseau);
  const annee = anneeScolaire(aujourdhui);
  const niveaux = await niveauxDeLAnnee(base, annee);
  const niveau = niveauDemande && niveaux.includes(niveauDemande) ? niveauDemande : (niveaux[0] ?? null);
  return { base, annee, aujourdhui, mural: `${heureMuraleDuCentre(maintenant, fuseau).replace('T', ' ')}:00`, niveaux, niveau };
}

export function echecDesSimulations(error: unknown): NextResponse {
  if (error instanceof SimulationRefusee) return NextResponse.json({ error: error.code }, { status: error.code === 'seance_tenue' || error.code === 'creneau_servi' ? 409 : 400 });
  if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
  logger.error('SIS : les simulations ont échoué', { error: error instanceof Error ? error.message : 'inconnu' });
  return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
}
