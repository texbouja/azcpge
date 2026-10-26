import { NextRequest, NextResponse } from 'next/server';
import { echec } from '@/lib/lms/reponses';
import { tracer } from '@/lib/sis/trace';
import { lesPropositions, proposer } from '@/lib/lms/sujets-proposes-en-base';
import { lireLaProposition } from '@/lib/lms/sujets-proposes';
import { lActeurDesPropositions, refusDeProposition } from '@/lib/lms/sujets-proposes-route';

/**
 * GET / POST /api/lms/sujets/propositions — **les sujets proposés** (0.64.1).
 * GET : les siennes, et — pour qui valide — celles qui attendent. POST :
 * proposer un sujet ; ses fichiers restent dans ses Files.
 */
export async function GET(request: NextRequest) {
  try {
    const e = await lActeurDesPropositions(request);
    if ('reponse' in e) return e.reponse;
    return NextResponse.json({ ...(await lesPropositions(e.acteur, e.valider)), proposer: e.proposer, valider: e.valider });
  } catch (error) {
    return refusDeProposition(error) ?? echec(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const e = await lActeurDesPropositions(request);
    if ('reponse' in e) return e.reponse;
    if (!e.proposer) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const lu = lireLaProposition((await request.json().catch(() => ({}))) as Record<string, unknown>);
    if (!lu.ok) return NextResponse.json({ error: 'champs_manquants', champs: lu.champs }, { status: 400 });
    const id = await proposer(e.acteur, lu.proposition);
    await tracer({ sujet: e.acteur.adresse, role: 'tutor', genre: 'ecriture', objet: 'sujet_propose', objetId: id, detail: `proposé : ${lu.proposition.concours} ${lu.proposition.session} — ${lu.proposition.epreuve}` });
    return NextResponse.json({ id });
  } catch (error) {
    return refusDeProposition(error) ?? echec(error);
  }
}
