import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { estUneVoie, laVoie, poserLaVoie } from '@/lib/lms/voie';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/colles/voie — la voie de publication du colleur ;
 * PUT /api/lms/colles/voie { voie } — il la choisit (0.22.2, lot 3).
 *
 * À qui publie dans le LMS (`lms`, publier), pour lui-même : la personne se
 * lit dans la session.
 */
async function contexte(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'publier');
  if (!verdict.ok) return { reponse: verdict.reponse } as const;
  const base = baseSis();
  const personneId = await personneParAdresse(base, verdict.garde.adresse);
  if (!personneId) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;
  return { verdict, base, personneId } as const;
}

export async function GET(request: NextRequest) {
  try {
    const c = await contexte(request);
    if ('reponse' in c) return c.reponse;
    return NextResponse.json(await laVoie(c.base, c.personneId));
  } catch (error) {
    return echec(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const c = await contexte(request);
    if ('reponse' in c) return c.reponse;
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    if (!estUneVoie(corps.voie)) return NextResponse.json({ error: 'voie_inconnue' }, { status: 400 });
    await poserLaVoie(c.base, c.personneId, corps.voie);
    await tracer({ sujet: c.verdict.garde.adresse, role: c.verdict.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'voie_de_colle', objetId: c.personneId, detail: corps.voie });
    return NextResponse.json(await laVoie(c.base, c.personneId));
  } catch (error) {
    return echec(error);
  }
}
