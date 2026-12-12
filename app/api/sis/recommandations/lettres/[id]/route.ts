/**
 * **Agir sur une demande** (chantier 0.97, lots 4 et 5).
 *
 * PATCH `{ action, modeleId?, enseignantId? }` :
 * - `accepter`, `decliner` — l'enseignant (la sienne) ou la direction ;
 * - `reattribuer` — la direction ;
 * - `remettre`, `rouvrir` — l'enseignant (la sienne).
 * DELETE : retirer — l'élève (la sienne, sans lettre) ou la direction.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { porteeSur, reattribuer, regardDuCompte, remettre, repondre, retirer, rouvrir } from '@/lib/sis/recommandations-lettres';
import { ECRAN_DES_RECOMMANDATIONS as ECRAN, idOuRien, refusDesRecommandations, texte } from '@/lib/sis/recommandations-reponses';
import { tracer } from '@/lib/sis/trace';

const INTROUVABLE = () => NextResponse.json({ error: 'Introuvable' }, { status: 404 });

export const runtime = 'nodejs';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, ECRAN, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const { id } = await params;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = texte(corps.action, 20);
  try {
    const base = baseSis();
    const r = await regardDuCompte(base, garde);
    if (!(await porteeSur(base, r, id))) return INTROUVABLE();
    const domaine = garde.adresse.split('@')[1] ?? '';
    const direction = r.vue === 'direction';
    const enseignant = r.vue === 'enseignant';
    if ((action === 'accepter' || action === 'decliner') && (direction || enseignant)) await repondre(base, domaine, id, action === 'accepter', idOuRien(corps.modeleId));
    else if (action === 'reattribuer' && direction) await reattribuer(base, id, idOuRien(corps.enseignantId) ?? '');
    else if (action === 'remettre' && enseignant) await remettre(base, id);
    else if (action === 'rouvrir' && enseignant) await rouvrir(base, id);
    else return INTROUVABLE();
    await tracer({ sujet: garde.adresse, role: garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'recommandation', objetId: id, detail: action });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return refusDesRecommandations(error);
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, ECRAN, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const { id } = await params;
  try {
    const base = baseSis();
    const r = await regardDuCompte(base, garde);
    if ((r.vue !== 'direction' && r.vue !== 'eleve') || !(await porteeSur(base, r, id))) return INTROUVABLE();
    await retirer(base, id, r.vue === 'eleve' ? r.moi : null);
    await tracer({ sujet: garde.adresse, role: garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'recommandation', objetId: id, detail: 'retirée' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return refusDesRecommandations(error);
  }
}
