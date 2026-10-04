/**
 * POST /api/sis/taches/personnelles `{ titre, note?, jour?, heure? }` — une
 * tâche que la personne qui demande se pose (0.29, lot 4).
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { lireLaSaisie, poserLaTache } from '@/lib/sis/taches-personnelles';
import { logger } from '@/lib/logger';

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'taches', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const lu = lireLaSaisie((await request.json().catch(() => ({}))) as Record<string, unknown>);
  if (!lu.ok) return NextResponse.json({ error: 'saisie_invalide', champs: [lu.champ] }, { status: 400 });
  try {
    const base = baseSis();
    const personneId = await personneParAdresse(base, verdict.garde.adresse);
    if (!personneId) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    return NextResponse.json({ tache: await poserLaTache(base, personneId, lu.saisie) }, { status: 201 });
  } catch (error) {
    logger.error('SIS : la tâche ne s’est pas posée', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
