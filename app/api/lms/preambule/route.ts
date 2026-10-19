import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { ecrireLePreambule, lireLePreambule } from '@/lib/lms/preambule-en-base';
import { COMMANDES_MAX, lesCommandes, refusDuPreambule } from '@/lib/lms/preambule';
import { echec } from '@/lib/lms/reponses';

/**
 * GET / PUT /api/lms/preambule — **le préambule KaTeX du centre** (0.32.11).
 * Tout lecteur du LMS le lit : chaque formule en dépend. Seule
 * l'administration l'écrit (Paramètres › Préambule) ; pour les autres, le
 * PUT n'existe pas (404).
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    return NextResponse.json({ commandes: await lireLePreambule(baseSis()) });
  } catch (error) {
    return echec(error);
  }
}

export async function PUT(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  if (!verdict.garde.session.roles.includes('admin')) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const commandes = lesCommandes(corps.commandes);
    if (!commandes || commandes.length > COMMANDES_MAX) return NextResponse.json({ error: 'commandes_invalides' }, { status: 400 });
    const refus = refusDuPreambule(commandes);
    if (refus) return NextResponse.json({ error: 'commande_refusee', detail: refus }, { status: 400 });
    await ecrireLePreambule(baseSis(), commandes, verdict.garde.adresse);
    await tracer({
      sujet: verdict.garde.adresse,
      role: verdict.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'preambule',
      objetId: 'centre',
      detail: `${commandes.length} commande(s)`
    });
    return NextResponse.json({ commandes });
  } catch (error) {
    return echec(error);
  }
}
