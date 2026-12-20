/**
 * **Agir sur une demande** (chantier 0.97, lots 4 et 5).
 *
 * PATCH `{ action, modeleId?, enseignantId? }` :
 * - `accepter`, `decliner` — l'enseignant seul, la sienne : la direction
 *   réattribue, elle ne répond pas à sa place (Sadik, 12 déc.) ;
 * - `reattribuer` — la direction ;
 * - `remettre`, `rouvrir` — l'enseignant (la sienne) ;
 * - `clore`, `retablir` — la direction.
 * DELETE : retirer — l'élève (la sienne, sans lettre) ou la direction.
 *
 * La réponse à sa demande, et chaque remise, partent à l'élève par courrier
 * (lot 6) ; l'échec de l'avis ne défait pas le geste.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { clore, deQuoiAvertir, LettreRefusee, porteeSur, reattribuer, regardDuCompte, remettre, repondre, retablir, retirer, rouvrir } from '@/lib/sis/recommandations-lettres';
import { ECRAN_DES_RECOMMANDATIONS as ECRAN, idOuRien, refusDesRecommandations, texte } from '@/lib/sis/recommandations-reponses';
import { tracer } from '@/lib/sis/trace';
import { avisDeRemise, avisDeReponse } from '@/lib/sis/recommandations-avis';
import { expedierCourrier } from '@/lib/sis/courrier';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { logger } from '@/lib/logger';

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
    if ((action === 'accepter' || action === 'decliner') && enseignant) await repondre(base, domaine, id, action === 'accepter', idOuRien(corps.modeleId));
    else if (action === 'reattribuer' && direction) await reattribuer(base, id, idOuRien(corps.enseignantId) ?? '');
    else if (action === 'remettre' && enseignant) await remettre(base, id);
    else if (action === 'rouvrir' && enseignant) await rouvrir(base, id);
    else if (action === 'clore' && direction) {
      if (!(await clore(base, [id])).length) throw new LettreRefusee('etat');
    } else if (action === 'retablir' && direction) await retablir(base, id);
    else return INTROUVABLE();
    await tracer({ sujet: garde.adresse, role: garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'recommandation', objetId: id, detail: action });
    if (action === 'accepter' || action === 'decliner' || action === 'remettre') await avertirLEleve(request, base, id, action);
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

/** L'avis à l'élève : sa demande à lui, répondue ; ou sa lettre, remise. */
async function avertirLEleve(request: NextRequest, base: ReturnType<typeof baseSis>, id: string, action: 'accepter' | 'decliner' | 'remettre') {
  try {
    const a = await deQuoiAvertir(base, id);
    // Une demande de la direction n'attend pas de réponse de l'élève : il n'apprend que la remise.
    if (!a.eleve || (action !== 'remettre' && a.origine !== 'eleve')) return;
    const creds = await getStalwartCredentials(request);
    if (!creds) return;
    const avis = action === 'remettre' ? avisDeRemise(a) : avisDeReponse({ ...a, issue: action === 'accepter' ? 'acceptee' : 'declinee' });
    await expedierCourrier(creds, { destinataire: a.eleve, sujet: avis.sujet, corps: avis.corps, lien: '/sis/recommandations' });
  } catch (error) {
    logger.warn('Recommandations : l’avis à l’élève n’est pas parti', { action, error: error instanceof Error ? error.message : 'inconnu' });
  }
}
