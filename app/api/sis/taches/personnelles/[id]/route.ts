/**
 * PATCH /api/sis/taches/personnelles/<id> `{ faite }` ou `{ titre, note,
 * jour, heure }` — cocher, ou corriger ; DELETE — retirer (0.29, lot 4).
 * Une tâche d'une autre personne n'existe pas (404).
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { lireLaSaisie, modifierLaTache, retirerLaTache } from '@/lib/sis/taches-personnelles';
import { logger } from '@/lib/logger';

type Contexte = { params: Promise<{ id: string }> };

async function personne(request: NextRequest) {
  const verdict = await exigerEcran(request, 'taches', 'ecrire', 'ecriture');
  if (!verdict.ok) return { reponse: verdict.reponse };
  const base = baseSis();
  const personneId = await personneParAdresse(base, verdict.garde.adresse);
  if (!personneId) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) };
  return { base, personneId };
}

export async function PATCH(request: NextRequest, { params }: Contexte) {
  const { id } = await params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const faite = typeof corps.faite === 'boolean' ? corps.faite : undefined;
  const corrige = 'titre' in corps;
  const lu = corrige ? lireLaSaisie(corps) : null;
  if (lu && !lu.ok) return NextResponse.json({ error: 'saisie_invalide', champs: [lu.champ] }, { status: 400 });
  if (faite === undefined && !corrige) return NextResponse.json({ error: 'rien_a_poser' }, { status: 400 });
  try {
    const p = await personne(request);
    if ('reponse' in p) return p.reponse;
    const tache = await modifierLaTache(p.base, p.personneId, id, { saisie: lu?.ok ? lu.saisie : undefined, faite }, new Date());
    if (!tache) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    return NextResponse.json({ tache });
  } catch (error) {
    logger.error('SIS : la tâche ne s’est pas modifiée', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest, { params }: Contexte) {
  const { id } = await params;
  try {
    const p = await personne(request);
    if ('reponse' in p) return p.reponse;
    if (!(await retirerLaTache(p.base, p.personneId, id))) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    logger.error('SIS : la tâche ne s’est pas retirée', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
