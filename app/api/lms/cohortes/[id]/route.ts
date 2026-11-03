/**
 * **Une cohorte de professeur** (chantier 0.20.1, lot 2) — sa correction
 * (clore, c'est poser sa fin) et son retrait, par qui en a le droit.
 *
 * **Une archive se rouvre** (0.20.9) : sa fin, repoussée au-delà
 * d'aujourd'hui, rend à ses publications leur partage (Sadik, 3 nov.).
 */
import { NextRequest, NextResponse } from 'next/server';
import { tracer } from '@/lib/sis/trace';
import { ConfigurationIncomplete } from '@/lib/sis/configuration';
import { bornesDeLAnnee } from '@/lib/sis/calendrier';
import { lireLaCohorte } from '@/lib/sis/cohorte';
import { cohortesDeLAnnee, connusDe, contexteDesCohortes, ecrireLaCohorte, estUnDoublon, retirerLaCohorte } from '@/lib/sis/cohortes-en-base';
import { peutCorriger, peutRetirer } from '@/lib/lms/cohortes';
import { demandeur } from '@/lib/lms/cohortes-route';
import { logger } from '@/lib/logger';
import { rouvrirLesArchives } from '@/lib/lms/archives';
import { dossierRacine } from '@/lib/lms/publications';
import { origineDe } from '@/lib/lms/origine';
import { droitsDesTaches } from '@/lib/mur/droits-des-taches';

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: NextRequest, contexte: Params) {
  const d = await demandeur(request);
  if (!d.ok) return d.reponse;
  const { base, qui, garde, annee, aujourdhui } = d;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  try {
    const avant = (await cohortesDeLAnnee(base, annee, 'professeur')).find((c) => c.id === id);
    if (!avant || !peutCorriger(avant, qui)) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    const archivee = avant.finLe < aujourdhui;

    // La série d'une cohorte qu'on corrige sans l'avoir formée est celle de
    // son créateur : on lit donc parmi toutes les séries des professeurs.
    const lu = lireLaCohorte(corps, connusDe(await contexteDesCohortes(base, annee, 'professeur'), bornesDeLAnnee(annee)));
    if (!lu.ok) return NextResponse.json({ error: lu.error, champs: lu.champs }, { status: 400 });
    if (!lu.cohorte.matiereId) return NextResponse.json({ error: 'matiere_manquante', champs: ['matiereId'] }, { status: 400 });
    // Une archive ne se corrige que pour se rouvrir.
    if (archivee && lu.cohorte.finLe < aujourdhui) return NextResponse.json({ error: 'activite_archivee' }, { status: 409 });

    const r = await ecrireLaCohorte(base, id, lu.cohorte, annee, qui.adresse, 'professeur');
    if (!r.ok) return NextResponse.json(r, { status: r.error === 'introuvable' ? 404 : 409 });
    if (archivee) {
      const [creds, lmsId] = await Promise.all([droitsDesTaches('lms:archives'), dossierRacine(base, 'compte')]);
      if (creds && lmsId) {
        const ctx = { base, creds, lmsId, domaine: qui.adresse.split('@')[1] ?? '', origine: origineDe(request) };
        await rouvrirLesArchives(ctx, id).catch((error) =>
          logger.warn('LMS : une archive rouverte n’a pas rendu ses partages', { cohorte: id, error: error instanceof Error ? error.message : 'inconnu' })
        );
      }
    }

    await tracer({
      sujet: qui.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'cohorte',
      objetId: id,
      detail: `cohorte « ${lu.cohorte.nom} » ${archivee ? 'rouverte' : 'corrigée'} (LMS) · ${lu.cohorte.debutLe} → ${lu.cohorte.finLe} · ${lu.cohorte.membres.length} élève(s)`
    });
    return NextResponse.json({ id });
  } catch (error) {
    if (estUnDoublon(error)) return NextResponse.json({ error: 'deja_dans_la_serie', noms: [] }, { status: 409 });
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('LMS : la cohorte ne s’est pas corrigée', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest, contexte: Params) {
  const d = await demandeur(request);
  if (!d.ok) return d.reponse;
  const { base, qui, garde, annee, aujourdhui } = d;
  const { id } = await contexte.params;

  try {
    const avant = (await cohortesDeLAnnee(base, annee, 'professeur')).find((c) => c.id === id);
    if (!avant || !peutRetirer(avant, qui)) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    if (avant.finLe < aujourdhui) return NextResponse.json({ error: 'activite_archivee' }, { status: 409 });
    if (!(await retirerLaCohorte(base, id, 'professeur'))) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    await tracer({ sujet: qui.adresse, role: garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'cohorte', objetId: id, detail: 'cohorte retirée (LMS)' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if ((error as { code?: string })?.code === '23503') return NextResponse.json({ error: 'cohorte_employee' }, { status: 409 });
    logger.error('LMS : la cohorte ne s’est pas retirée', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
