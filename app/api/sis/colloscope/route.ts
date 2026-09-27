/**
 * **Les colloscopes de l'année** (chantier 0.22, lot 3) — une table sans
 * dates par classe, pour l'écran *Colloscope* du temps.
 */
import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { matieres, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { colloscopesDeLAnnee } from '@/lib/sis/colloscope-en-base';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'colloscope', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));

    const peutEcrire = verdict.garde.ecrit('colloscope');

    // Ce que la modale d'une ligne propose, pour qui peut la corriger.
    const choix = peutEcrire
      ? await Promise.all([
          base.select({ id: matieres.id, nom: matieres.nomCourt }).from(matieres).orderBy(asc(matieres.nomCourt)),
          base
            .select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom })
            .from(personnes)
            .where(eq(personnes.statut, 'enseignant'))
            .orderBy(asc(personnes.nom), asc(personnes.prenom))
        ]).then(([m, p]) => ({ matieres: m, colleurs: p.map((c) => ({ id: c.id, nom: `${c.nom} ${c.prenom}` })) }))
      : null;

    return NextResponse.json({ annee, colloscopes: await colloscopesDeLAnnee(base, annee), peutEcrire, choix });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : les colloscopes ne se sont pas lus', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
