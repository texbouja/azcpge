import { NextRequest, NextResponse } from 'next/server';
import { avecLaCopie, lesProgrammesOfficiels } from '@/lib/lms/programmes-officiels';
import { laCopie } from '@/lib/mur/copie-de-files';
import { cleDuProgramme } from '@/lib/taches/programmes-dans-fichiers';
import { dossierRacine } from '@/lib/lms/publications';
import { compteLms } from '@/lib/lms/fichiers';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { echec } from '@/lib/lms/reponses';

type Contexte = { params: Promise<{ id: string }> };

/**
 * GET /api/lms/programmes/officiels/:id — **un programme ouvert** (0.38) :
 * sa fiche, son texte — tels que Files les porte (0.61) —, et le document de *Files* que l'éditeur ouvre (`compte:nœud`),
 * à qui ouvre les *Éditeurs* et voit le dossier *Programmes*.
 */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const copie = await laCopie('programme');
    const p = avecLaCopie(lesProgrammesOfficiels(), copie.textes).find((x) => x.fiche.id === id);
    if (!p) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

    const editeurs = !!mur.garde.session.ecrans.lms?.consulter;
    let document: string | null = editeurs ? (copie.documents.get(id) ?? null) : null;
    if (!document && editeurs) {
      const [noeud, creds] = await Promise.all([dossierRacine(mur.base, cleDuProgramme(id)), getStalwartCredentials(request)]);
      const lmsId = noeud && creds ? await compteLms(creds, mur.garde.adresse.split('@')[1] ?? '').catch(() => null) : null;
      if (noeud && lmsId) document = `${lmsId}:${noeud}`;
    }
    return NextResponse.json({ fiche: p.fiche, texte: p.texte, document });
  } catch (error) {
    return echec(error);
  }
}
