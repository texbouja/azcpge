import { NextRequest, NextResponse } from 'next/server';
import { colleurDuCreneau } from '@/lib/lms/planche-route';
import { laColle, lesPlanches } from '@/lib/lms/planche';
import { enoncesEnregistres } from '@/lib/lms/enonces';
import { sourceDesPlanchesDuGroupe, type PlancheDuGroupe } from '@/lib/sis/planche';
import { formatDeLAdresse } from '@/lib/sis/format-des-planches';
import { imposer } from '@/lib/sis/imposition';
import { CompositionRefusee, composer } from '@/lib/sis/typst';
import { echec } from '@/lib/lms/reponses';
import { lePreambuleDuCentre } from '@/lib/lms/preambule-en-base';

/**
 * GET /api/lms/colles/planches/groupe?creneau&semaine&papier&orientation&par
 * — **les planches du groupe, à imprimer** (0.22, lot 7.3) : un seul PDF,
 * composé des planches enregistrées, au format choisi (0.22.10 ; A4 paysage,
 * deux par feuille, à défaut). Au colleur du créneau seul.
 */
export async function GET(request: NextRequest) {
  try {
    const p = request.nextUrl.searchParams;
    const creneauId = p.get('creneau') ?? '';
    const semaine = p.get('semaine') ?? '';
    const c = await colleurDuCreneau(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;
    const colle = await laColle(c.acteur.base, creneauId, semaine);
    if (!colle) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const { programme } = await lesPlanches(c.acteur.base, creneauId, semaine);

    // Les fichiers du dépôt, nommés par leur dépôt : un même fichier inclus
    // par deux planches ne se pose qu'une fois (0.22.9).
    const fichiers: Record<string, Buffer> = {};
    const planches: PlancheDuGroupe[] = [];
    for (const e of colle.eleves) {
      const enonces = (await enoncesEnregistres(c.acteur, creneauId, semaine, e.id, fichiers))?.enonces ?? null;
      planches.push({ eleve: e.nom, enonces });
    }

    const { eleves: _e, debut: _d, fin: _f, matiereId: _m, seanceId: _s, appelFait: _a, ...commun } = colle;
    try {
      const format = formatDeLAdresse(p);
      const cases = await composer(sourceDesPlanchesDuGroupe({ ...commun, programme }, planches, await lePreambuleDuCentre(c.acteur.base), format), 'pdf', Object.keys(fichiers).length ? fichiers : undefined);
      const pdf = await imposer(cases, format);
      // Le jour de la colle et son créneau, en heure murale (Sadik, 28 oct.) :
      // deux colles de la même semaine ne se disputent plus un nom.
      const heure = (mural: string) => mural.slice(11, 16).replace(':', 'h');
      const nom = `planches-${colle.classe}-${colle.groupe ?? ''}-${colle.debut.slice(0, 10)}-${heure(colle.debut)}-${heure(colle.fin)}.pdf`.replace(/[^A-Za-z0-9.*-]+/g, '-').replace(/-+/g, '-');
      return new NextResponse(new Uint8Array(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${nom}"`, 'Cache-Control': 'no-store' } });
    } catch (e) {
      if (!(e instanceof CompositionRefusee)) throw e;
      return NextResponse.json({ error: 'composition', detail: e.detail.split('\n').find((l) => l.startsWith('error:')) ?? e.refus }, { status: 422 });
    }
  } catch (error) {
    return echec(error);
  }
}
