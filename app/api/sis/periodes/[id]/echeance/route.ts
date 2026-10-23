/**
 * POST /api/sis/periodes/[id]/echeance — **publier une échéance TIPE**
 * (chantier 0.90, lot 3) : le calendrier de chaque classe visée est repoussé,
 * l'échéance comprise. Un geste, comme la publication de l'emploi du temps ;
 * au nom de qui le fait.
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { periodes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { SeanceIntraduisible } from '@/lib/sis/calendrier';
import { pousserLaClasse } from '@/lib/sis/calendrier-de-la-classe';
import { classesDeLaPeriode } from '@/lib/sis/devoir-en-base';
import { NATURE_DU_TIPE } from '@/lib/sis/natures';
import { CalendrierRefuse } from '@/lib/sis/poussee-calendrier';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

export async function POST(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'agenda', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const creds = await getStalwartCredentials(request);
  if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });

  try {
    const base = baseSis();
    const [p] = await base.select({ type: periodes.type, libelle: periodes.libelle }).from(periodes).where(eq(periodes.id, id)).limit(1);
    if (!p) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    if (p.type !== NATURE_DU_TIPE) return NextResponse.json({ error: 'type_inconnu' }, { status: 409 });

    const classes = await classesDeLaPeriode(base, id);
    if (!classes.length) return NextResponse.json({ error: 'classes_manquantes', champs: ['classeIds'] }, { status: 409 });

    let calendriers = 0;
    const sansGroupe: string[] = [];
    for (const classeId of classes) {
      const r = await pousserLaClasse(creds, base, classeId);
      if (r.ok) calendriers++;
      else sansGroupe.push(classeId);
    }

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'periode',
      objetId: id,
      detail: `échéance TIPE « ${p.libelle} » publiée dans ${calendriers} calendrier(s)`
    });

    return NextResponse.json({ calendriers, sansGroupe });
  } catch (error) {
    if (error instanceof CalendrierRefuse || error instanceof SeanceIntraduisible) {
      return NextResponse.json({ error: 'calendrier_refuse', code: error.code }, { status: 502 });
    }
    logger.error('SIS : l’échéance ne s’est pas publiée', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
