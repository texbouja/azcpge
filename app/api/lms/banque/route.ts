import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { acteurDe } from '@/lib/lms/acces';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { colleEtEleve } from '@/lib/lms/colles';
import { BanqueRefusee, POIDS_MAX, TYPES_D_IMAGE, banqueDe, deposerALaBanque, retirerDeLaBanque, type FichierRecu } from '@/lib/lms/banque';
import { tracer } from '@/lib/sis/trace';
import { echec } from '@/lib/lms/reponses';

/**
 * GET / POST / DELETE /api/lms/banque — **la banque de planches** du colleur
 * qui demande (chantier 0.30), à lui seul : aucun identifiant de personne ne
 * se lit dans la requête. Le dépôt arrive en `multipart/form-data` : un
 * `.md` et les images qu'il inclut. La banque vit dans ses Files,
 * `Contenu/Banque/` (0.32).
 */
async function leColleur(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return { reponse: verdict.reponse } as const;
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) } as const;
  const personneId = await personneParAdresse(acteur.base, acteur.adresse);
  const { colleur } = personneId ? await colleEtEleve(acteur.base, personneId, acteur.anneeCourante) : { colleur: false };
  if (!colleur) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;
  return { acteur, garde: verdict.garde } as const;
}

export async function GET(request: NextRequest) {
  try {
    const c = await leColleur(request);
    if ('reponse' in c) return c.reponse;
    return NextResponse.json({ fichiers: await banqueDe(c.acteur) });
  } catch (error) {
    return echec(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const c = await leColleur(request);
    if ('reponse' in c) return c.reponse;
    const forme = await request.formData().catch(() => null);
    const recus = (forme?.getAll('fichiers') ?? []).filter((f): f is File => f instanceof File);
    if (recus.reduce((s, f) => s + f.size, 0) > POIDS_MAX) return NextResponse.json({ error: 'trop_lourd' }, { status: 413 });
    const lus: FichierRecu[] = await Promise.all(
      recus.map(async (f) => ({ nom: f.name.slice(0, 200), type: f.type, octets: Buffer.from(await f.arrayBuffer()) }))
    );
    const mds = lus.filter((f) => /\.md$/i.test(f.nom));
    if (mds.length !== 1) return NextResponse.json({ error: mds.length ? 'plusieurs_md' : 'sans_md' }, { status: 400 });
    const images = lus.filter((f) => f !== mds[0]);
    if (images.some((f) => !TYPES_D_IMAGE.test(f.type))) return NextResponse.json({ error: 'fichier_non_pris' }, { status: 400 });

    const fichier = await deposerALaBanque(c.acteur, { ...mds[0], type: 'text/markdown' }, images);
    await tracer({
      sujet: c.acteur.adresse,
      role: c.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'banque_de_planches',
      objetId: fichier.id,
      detail: `déposé : ${fichier.nom}`
    });
    return NextResponse.json(fichier);
  } catch (error) {
    if (error instanceof BanqueRefusee) return NextResponse.json({ error: error.refus.code, ...error.refus }, { status: 409 });
    return echec(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const c = await leColleur(request);
    if ('reponse' in c) return c.reponse;
    const id = request.nextUrl.searchParams.get('id') ?? '';
    if (!(await retirerDeLaBanque(c.acteur, id))) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    await tracer({
      sujet: c.acteur.adresse,
      role: c.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'banque_de_planches',
      objetId: id,
      detail: 'retiré'
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
