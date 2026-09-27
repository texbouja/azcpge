/**
 * **Corriger une ligne du colloscope** (chantier 0.22, lot 3.1) — sa
 * rotation et ses créneaux, sans repasser par l'import.
 *
 * La correction n'écrit que le colloscope : l'emploi du temps ne bouge qu'à
 * *Intégrer*, le Calendrier qu'au *Publier* de l'emploi du temps. Elle
 * **dépublie** la classe (journal, 27 sept.) : republier renvoie l'avis.
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { matieres, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { lireLaLigne } from '@/lib/sis/colloscope-ligne';
import { corrigerLaLigne, laLigne } from '@/lib/sis/colloscope-en-base';
import { groupesDeLaClasse } from '@/lib/sis/rattrapage-en-base';
import { logger } from '@/lib/logger';

export async function PUT(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'colloscope', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  try {
    const base = baseSis();
    const ligne = await laLigne(base, id);
    if (!ligne) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const [groupes, lesMatieres, colleurs] = await Promise.all([
      groupesDeLaClasse(base, ligne.classeId, ligne.annee),
      base.select({ id: matieres.id }).from(matieres),
      base.select({ id: personnes.id }).from(personnes).where(eq(personnes.statut, 'enseignant'))
    ]);

    const lu = lireLaLigne(corps, {
      colonnes: ligne.colonnes,
      groupes: new Set(groupes),
      matieres: new Set(lesMatieres.map((m) => m.id)),
      colleurs: new Set(colleurs.map((c) => c.id)),
      creneaux: ligne.creneaux
    });
    if (!lu.ok) return NextResponse.json({ error: lu.error, champs: lu.champs }, { status: 400 });

    await base.transaction((tx) => corrigerLaLigne(tx, id, ligne.colloscopeId, lu.ligne));

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'colloscope',
      objetId: ligne.classeId,
      detail: `ligne ${ligne.rang} corrigée : ${lu.ligne.rotation.join(' ')} · ${lu.ligne.creneaux.length} créneau(x)`
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    logger.error('SIS : la ligne du colloscope ne s’est pas corrigée', {
      error: error instanceof Error ? error.message : 'inconnu'
    });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
