import { NextRequest, NextResponse } from 'next/server';
import { colleurDuCreneau } from '@/lib/lms/planche-route';
import { laColle, lesPlanches } from '@/lib/lms/planche';
import { enoncesEnregistres } from '@/lib/lms/enonces';
import { sourceDesPlanchesDuGroupe, type Depot, type PlancheDuGroupe } from '@/lib/sis/planche';
import { CompositionRefusee, composer } from '@/lib/sis/typst';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/colles/planches/groupe?creneau&semaine — **les planches du
 * groupe, à imprimer** (0.22, lot 7.3) : un seul PDF, A4 paysage, une colonne
 * par élève, composé des planches enregistrées. Au colleur du créneau seul.
 */
export async function GET(request: NextRequest) {
  try {
    const p = request.nextUrl.searchParams;
    const creneauId = p.get('creneau') ?? '';
    const semaine = p.get('semaine') ?? '';
    const c = await colleurDuCreneau(request, creneauId);
    if ('reponse' in c) return c.reponse;
    const colle = await laColle(c.acteur.base, creneauId, semaine);
    if (!colle) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const { programme } = await lesPlanches(c.acteur.base, creneauId, semaine);

    // Chaque fichier déposé prend son nom dans le dossier de composition.
    const fichiers: Record<string, Buffer> = {};
    const planches: PlancheDuGroupe[] = [];
    for (const [i, e] of colle.eleves.entries()) {
      const lus = await enoncesEnregistres(c.acteur, creneauId, semaine, e.id);
      let enonces: string | Depot | null = null;
      if (lus && !('refus' in lus)) {
        if (typeof lus.enonces === 'string') enonces = lus.enonces;
        else {
          const [ancien, octets] = Object.entries(lus.fichiers ?? {})[0] ?? [];
          if (ancien && octets) {
            const nom = ancien.replace(/^depot\./, `depot-${i}.`);
            fichiers[nom] = octets;
            enonces = { chemin: `/${nom}`, pages: lus.enonces.pages };
          }
        }
      }
      planches.push({ eleve: e.nom, enonces });
    }

    const { eleves: _e, debut: _d, fin: _f, matiereId: _m, seanceId: _s, appelFait: _a, ...commun } = colle;
    try {
      const pdf = await composer(sourceDesPlanchesDuGroupe({ ...commun, programme }, planches), 'pdf', Object.keys(fichiers).length ? fichiers : undefined);
      const nom = `planches-${colle.classe}-${colle.groupe ?? ''}-${semaine}.pdf`.replace(/[^A-Za-z0-9.*-]+/g, '-');
      return new NextResponse(new Uint8Array(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${nom}"`, 'Cache-Control': 'no-store' } });
    } catch (e) {
      if (!(e instanceof CompositionRefusee)) throw e;
      return NextResponse.json({ error: 'composition', detail: e.detail.split('\n').find((l) => l.startsWith('error:')) ?? e.refus }, { status: 422 });
    }
  } catch (error) {
    return echec(error);
  }
}
