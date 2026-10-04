/**
 * **Ajouter une colle au colloscope d'une classe** (chantier 0.22.3) — sans
 * repasser par l'import.
 *
 * La modale envoie un créneau et le groupe de la première semaine ; la
 * rotation s'en déduit (`rotationDeduite`). La colle rejoint la ligne qui
 * commence par ce groupe, ou en ouvre une. Comme une ligne corrigée, l'ajout
 * n'écrit que le colloscope, et **dépublie** la classe.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { lireLaColle, MAX_CRENEAUX, rotationDeduite } from '@/lib/sis/colloscope-ligne';
import { ajouterLaColle, colleursDesMatieres, colloscopesDeLAnnee, matieresDeColle } from '@/lib/sis/colloscope-en-base';
import { estDeDemonstration } from '@/lib/identite/voir-comme';
import { logger } from '@/lib/logger';
import { natureDeColloscope } from '@/lib/sis/natures';

export async function POST(request: NextRequest, contexte: { params: Promise<{ classeId: string }> }) {
  const verdict = await exigerEcran(request, 'colloscope', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { classeId } = await contexte.params;
  const nature = natureDeColloscope(request.nextUrl.searchParams.get('nature'));
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));
    const demonstration = estDeDemonstration(garde.adresse);
    const colloscope = (await colloscopesDeLAnnee(base, annee, nature, demonstration)).find((c) => c.classeId === classeId);
    if (!colloscope) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const lesMatieres = await matieresDeColle(base, annee);
    const colleurs = await colleursDesMatieres(base, new Set(lesMatieres.map((m) => m.id)), demonstration);
    const parMatiere = new Map<string, Set<string>>();
    for (const c of colleurs) {
      for (const m of c.matieres) (parMatiere.get(m) ?? parMatiere.set(m, new Set()).get(m)!).add(c.id);
    }

    const lu = lireLaColle(corps, {
      groupes: new Set(colloscope.groupes),
      matieres: new Set(lesMatieres.map((m) => m.id)),
      colleurs: parMatiere
    });
    if (!lu.ok) return NextResponse.json({ error: lu.error, champs: lu.champs }, { status: 400 });

    const { rotation, ligne } = rotationDeduite(lu.colle.groupe, colloscope.groupes, colloscope.colonnes, colloscope.lignes);
    const portee = ligne === null ? null : colloscope.lignes[ligne];
    if (portee && portee.creneaux.length >= MAX_CRENEAUX) {
      return NextResponse.json({ error: 'ligne_pleine', champs: ['groupe'] }, { status: 409 });
    }

    const ecrite = await base.transaction((tx) => ajouterLaColle(tx, { classeId, annee, nature }, portee?.id ?? null, rotation, lu.colle));

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'colloscope',
      objetId: classeId,
      detail: `colle ajoutée, ${portee ? `ligne ${portee.rang}` : 'ligne neuve'} : ${rotation.join(' ')} · ${lu.colle.creneau.matiereId}`
    });

    return NextResponse.json({ ...ecrite, rotation, ligneNeuve: !portee });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : la colle ne s’est pas ajoutée', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
