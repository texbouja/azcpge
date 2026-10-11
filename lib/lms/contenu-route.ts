import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran, type Garde } from '@/lib/sis/garde';
import { acteurDe, type Acteur } from '@/lib/lms/acces';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { colleEtEleve } from '@/lib/lms/colles';
import { ContenuRefuse } from '@/lib/lms/contenu';

/**
 * **Qui crée du contenu** (0.32, 0.32.9) : un professeur, la direction, un
 * colleur, un élève. Ses documents sont ceux que *Files* lui montre : rien de
 * plus que ce qu'il y voit.
 */
export async function leCreateur(request: NextRequest): Promise<{ acteur: Acteur; garde: Garde } | { reponse: NextResponse }> {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return { reponse: verdict.reponse };
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) };
  // L'élève tient ses propres documents (0.32.9).
  if (acteur.publier || acteur.tout || verdict.garde.session.roles.includes('eleve')) return { acteur, garde: verdict.garde };
  const personneId = await personneParAdresse(acteur.base, acteur.adresse);
  const { colleur } = personneId ? await colleEtEleve(acteur.base, personneId, acteur.anneeCourante) : { colleur: false };
  if (!colleur) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) };
  return { acteur, garde: verdict.garde };
}

/** Le refus d'un contenu, ou rien. */
export function refusDuContenu(error: unknown): NextResponse | null {
  if (!(error instanceof ContenuRefuse)) return null;
  const statut = error.code === 'introuvable' ? 404 : error.code === 'nom_invalide' ? 400 : error.code === 'lecture_seule' ? 403 : 409;
  return NextResponse.json({ error: error.code }, { status: statut });
}
