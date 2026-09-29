import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { acteurDe } from '@/lib/lms/acces';
import { leCreneau } from '@/lib/lms/planche';

/**
 * **Le colleur du créneau, et lui seul** (0.22, lot 6) : pour tout autre, la
 * planche n'existe pas (404). Commun à l'écriture et à l'aperçu.
 */
export async function colleurDuCreneau(request: NextRequest, creneauId: string) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return { reponse: verdict.reponse } as const;
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) } as const;
  const [personneId, creneau] = await Promise.all([personneParAdresse(acteur.base, acteur.adresse), leCreneau(acteur.base, creneauId)]);
  if (!personneId || !creneau || creneau.colleurId !== personneId) {
    return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;
  }
  return { acteur, creneau, garde: verdict.garde } as const;
}
