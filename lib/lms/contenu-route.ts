import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran, type Garde } from '@/lib/sis/garde';
import { acteurDe, type Acteur } from '@/lib/lms/acces';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { colleEtEleve } from '@/lib/lms/colles';
import { ContenuRefuse } from '@/lib/lms/contenu';

/**
 * **Qui crée du contenu** (0.32) : un professeur, la direction, un colleur —
 * pas un élève. Ses documents sont les siens : aucune route ne lit les
 * Files d'un autre.
 */
export async function leCreateur(request: NextRequest): Promise<{ acteur: Acteur; garde: Garde } | { reponse: NextResponse }> {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return { reponse: verdict.reponse };
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) };
  if (acteur.publier || acteur.tout) return { acteur, garde: verdict.garde };
  const personneId = await personneParAdresse(acteur.base, acteur.adresse);
  const { colleur } = personneId ? await colleEtEleve(acteur.base, personneId, acteur.anneeCourante) : { colleur: false };
  if (!colleur) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) };
  return { acteur, garde: verdict.garde };
}

/** Le refus d'un contenu, ou rien. */
export function refusDuContenu(error: unknown): NextResponse | null {
  if (!(error instanceof ContenuRefuse)) return null;
  const statut = error.code === 'introuvable' ? 404 : error.code === 'nom_invalide' ? 400 : 409;
  return NextResponse.json({ error: error.code }, { status: statut });
}
