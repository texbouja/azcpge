import { NextRequest, NextResponse } from 'next/server';
import { lesProgrammesOfficiels } from '@/lib/lms/programmes-officiels';
import { cleDuProgramme } from '@/lib/taches/programmes-dans-fichiers';
import { dossierRacine } from '@/lib/lms/publications';
import { compteLms } from '@/lib/lms/fichiers';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { echec } from '@/lib/lms/reponses';

type Contexte = { params: Promise<{ id: string }> };

/**
 * GET /api/lms/programmes/officiels/:id — **un programme ouvert** (0.38) :
 * sa fiche, son texte, et le document de *Files* que l'éditeur ouvre (`compte:nœud`),
 * à qui ouvre les *Éditeurs* et voit le dossier *Programmes*.
 */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const p = lesProgrammesOfficiels().find((x) => x.fiche.id === id);
    if (!p) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

    let document: string | null = null;
    if (mur.garde.session.ecrans.lms?.consulter) {
      const [noeud, creds] = await Promise.all([dossierRacine(mur.base, cleDuProgramme(id)), getStalwartCredentials(request)]);
      const lmsId = noeud && creds ? await compteLms(creds, mur.garde.adresse.split('@')[1] ?? '').catch(() => null) : null;
      if (noeud && lmsId) document = `${lmsId}:${noeud}`;
    }
    return NextResponse.json({ fiche: p.fiche, texte: p.texte, document });
  } catch (error) {
    return echec(error);
  }
}
