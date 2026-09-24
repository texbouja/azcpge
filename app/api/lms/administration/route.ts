import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { acteurDe } from '@/lib/lms/acces';
import { confier, poserLArborescence, trouverLeCompteLms } from '@/lib/lms/arborescence';
import { echec } from '@/lib/lms/reponses';

/**
 * POST /api/lms/administration — les gestes de l'administration du LMS
 * (plan 0.20, § 5), au nom de qui les fait :
 *
 * - `{ geste: 'dossiers' }` : poser les dossiers de l'année — un professeur
 *   arrivé en cours d'année a le sien ;
 * - `{ geste: 'confier', de, a }` : les documents d'un professeur qui part
 *   passent à son successeur.
 */
export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'administrer', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  try {
    const acteur = await acteurDe(request, verdict.garde);
    if (!acteur) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const lmsId = acteur.lmsId ?? (await trouverLeCompteLms(acteur.creds, acteur.domaine));
    if (!lmsId) return NextResponse.json({ error: 'compte_lms_absent' }, { status: 409 });
    const role = verdict.garde.session.roles[0] ?? 'inconnu';

    if (corps.geste === 'dossiers') {
      const r = await poserLArborescence(acteur.creds, acteur.base, lmsId, acteur.domaine, acteur.anneeCourante);
      await tracer({ sujet: acteur.adresse, role, genre: 'ecriture', objet: 'lms_dossiers', detail: `${r.crees.length} dossier(s) posé(s)` });
      return NextResponse.json(r);
    }

    if (corps.geste === 'confier') {
      const de = typeof corps.de === 'string' ? corps.de.trim().toLowerCase() : '';
      const a = typeof corps.a === 'string' ? corps.a.trim().toLowerCase() : '';
      if (!de.endsWith(`@${acteur.domaine}`) || !a.endsWith(`@${acteur.domaine}`) || de === a) {
        return NextResponse.json({ error: 'adresse_invalide', champs: ['de', 'a'] }, { status: 400 });
      }
      const fait = await confier(acteur.creds, acteur.base, lmsId, de, a);
      if (!fait) return NextResponse.json({ error: 'dossier_ou_compte_absent' }, { status: 409 });
      await tracer({ sujet: acteur.adresse, role, genre: 'ecriture', objet: 'lms_dossiers', objetId: de, detail: `confié à ${a}` });
      return NextResponse.json({ de, a });
    }

    return NextResponse.json({ error: 'geste_inconnu' }, { status: 400 });
  } catch (error) {
    return echec(error);
  }
}
