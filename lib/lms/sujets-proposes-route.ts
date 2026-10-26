import { NextRequest, NextResponse } from 'next/server';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { acteurDe, type Acteur } from '@/lib/lms/acces';
import { ContenuRefuse } from '@/lib/lms/contenu';
import { PropositionRefusee } from '@/lib/lms/sujets-proposes-en-base';

/**
 * **L'entrée des propositions de sujets** (0.64.1) : qui entre au mur, et y
 * propose (les professeurs) ou y valide (sisadmin@). Les autres n'en savent
 * rien : 404.
 */
export async function lActeurDesPropositions(
  request: NextRequest
): Promise<{ acteur: Acteur; proposer: boolean; valider: boolean } | { reponse: NextResponse }> {
  const mur = await exigerLeMur(request);
  if (!mur.ok) return { reponse: mur.reponse };
  const proposer = mur.garde.peut('lms', 'proposer_un_sujet');
  const valider = mur.garde.peut('lms', 'valider_les_sujets');
  if (!proposer && !valider) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) };
  const acteur = await acteurDe(request, mur.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) };
  return { acteur, proposer, valider };
}

export function refusDeProposition(error: unknown): NextResponse | null {
  if (error instanceof PropositionRefusee) {
    const statut = error.code === 'introuvable' ? 404 : error.code === 'fichier_hors_portee' ? 400 : 409;
    return NextResponse.json({ error: error.code }, { status: statut });
  }
  if (error instanceof ContenuRefuse) return NextResponse.json({ error: error.code }, { status: 409 });
  return null;
}
