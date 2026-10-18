import { NextRequest, NextResponse } from 'next/server';
import { exigerLeMur } from '@/lib/lms/mur-route';
import { nomsDes } from '@/lib/lms/blog-route';
import { echec } from '@/lib/lms/reponses';
import { lesSujetsDeConcours } from '@/lib/mur/copie-de-files';

/**
 * GET /api/lms/sujets/matieres/<matière> — **les sujets d'une matière**
 * (chantier 0.64) : leurs fiches, le nom de leur rédacteur, leurs PDF, et le
 * compte `lms` où la liseuse les lit ; à qui ouvre les *Éditeurs*, le
 * `Sujet.md` de chacun.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ matiere: string }> }) {
  try {
    const mur = await exigerLeMur(request);
    if (!mur.ok) return mur.reponse;
    const { matiere } = await params;
    const { matieres, compte } = await lesSujetsDeConcours();
    const m = matieres.find((x) => x.id === matiere);
    if (!m) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    const noms = await nomsDes(mur.base, [...new Set(m.sujets.flatMap((s) => (s.fiche.redacteur ? [s.fiche.redacteur] : [])))]);
    const editer = !!mur.garde.session.ecrans.lms?.consulter;
    return NextResponse.json({
      matiere: { id: m.id, nom: m.nom },
      compte,
      sujets: m.sujets.map((s) => ({
        ...s,
        redacteurNom: s.fiche.redacteur ? (noms.get(s.fiche.redacteur) ?? s.fiche.redacteur) : null,
        document: editer && s.surSite && compte ? `${compte}:${s.surSite}` : null
      }))
    });
  } catch (error) {
    return echec(error);
  }
}
