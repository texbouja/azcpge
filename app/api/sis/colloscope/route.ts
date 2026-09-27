/**
 * **Les colloscopes de l'année** (chantier 0.22, lot 3) — une table sans
 * dates par classe, pour l'écran *Colloscope* du temps.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { colleursDesMatieres, colloscopesDeLAnnee, matieresDeColle } from '@/lib/sis/colloscope-en-base';
import { niveauxDuColloscope } from '@/lib/sis/colloscope-niveaux';
import { logger } from '@/lib/logger';
import { natureDeColloscope } from '@/lib/sis/natures';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'colloscope', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));

    const peutEcrire = verdict.garde.ecrit('colloscope');

    // Ce que la modale d'une ligne propose, pour qui peut la corriger.
    // Les matières de colle seules, et leurs enseignants.
    const choix = peutEcrire
      ? await matieresDeColle(base, annee).then(async (m) => ({
          matieres: m,
          colleurs: await colleursDesMatieres(base, new Set(m.map((x) => x.id)))
        }))
      : null;

    const nature = natureDeColloscope(request.nextUrl.searchParams.get('nature'));
    const [lesColloscopes, niveaux] = await Promise.all([colloscopesDeLAnnee(base, annee, nature), niveauxDuColloscope(base, annee)]);
    return NextResponse.json({ annee, nature, colloscopes: lesColloscopes, niveaux, peutEcrire, choix });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : les colloscopes ne se sont pas lus', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
