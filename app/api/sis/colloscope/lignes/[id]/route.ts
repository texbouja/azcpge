/**
 * **Corriger une ligne du colloscope** (chantier 0.22, lot 3.1) — sa
 * rotation et ses créneaux, sans repasser par l'import.
 *
 * La correction n'écrit que le colloscope : l'emploi du temps ne bouge qu'à
 * *Intégrer*, le Calendrier qu'au *Publier* de l'emploi du temps. Elle
 * **dépublie** la classe (journal, 27 sept.) : republier renvoie l'avis.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { lireLaLigne } from '@/lib/sis/colloscope-ligne';
import { colleursDesMatieres, corrigerLaLigne, laLigne, matieresDeColle } from '@/lib/sis/colloscope-en-base';
import { estDeDemonstration } from '@/lib/identite/voir-comme';
import { logger } from '@/lib/logger';
import { natureDeColloscope } from '@/lib/sis/natures';
import { groupesPortesDe } from '@/lib/sis/groupes-de-serie';

export async function PUT(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'colloscope', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  try {
    const base = baseSis();
    const ligne = await laLigne(base, id);
    // Chacun son monde : la démonstration ne corrige que la classe DÉMO, et elle seule.
    const demonstration = estDeDemonstration(garde.adresse);
    if (!ligne || ligne.demonstration !== demonstration) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const [groupes, lesMatieres] = await Promise.all([
      groupesPortesDe(base, natureDeColloscope(ligne.nature), ligne.classeId, ligne.annee),
      matieresDeColle(base, ligne.annee)
    ]);
    const colleurs = await colleursDesMatieres(base, new Set(lesMatieres.map((m) => m.id)), demonstration);

    // Par matière, qui peut la coller.
    const parMatiere = new Map<string, Set<string>>();
    for (const c of colleurs) {
      for (const m of c.matieres) (parMatiere.get(m) ?? parMatiere.set(m, new Set()).get(m)!).add(c.id);
    }

    const lu = lireLaLigne(corps, {
      colonnes: ligne.colonnes,
      groupes: new Set(groupes),
      matieres: new Set(lesMatieres.map((m) => m.id)),
      colleurs: parMatiere,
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
