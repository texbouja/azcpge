/**
 * **Les modèles de lettre** (chantier 0.97, lot 2) — la direction.
 *
 * POST (multipart : `fichier`, `nom`, `organismeId`, `enseignantId`) : déposer.
 * PATCH `{ id, nom, organismeId, enseignantId }` : retoucher ce qu'il vise.
 * DELETE `?id=` : retirer.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { deposerUnModele, modifierUnModele, retirerUnModele, TAILLE_MAX_D_UN_MODELE } from '@/lib/sis/recommandations-modeles';
import { ECRAN_DES_RECOMMANDATIONS as ECRAN, idOuRien, refusDesRecommandations, texte } from '@/lib/sis/recommandations-reponses';
import { tracer } from '@/lib/sis/trace';

export const runtime = 'nodejs';

const trace = (garde: { adresse: string; session: { roles: string[] } }, objetId: string, detail: string) =>
  tracer({ sujet: garde.adresse, role: garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'recommandation_modele', objetId, detail });

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN, 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const formulaire = await request.formData().catch(() => null);
  const fichier = formulaire?.get('fichier');
  if (!formulaire || !(fichier instanceof File)) return NextResponse.json({ error: 'sans_fichier' }, { status: 400 });
  if (fichier.size > TAILLE_MAX_D_UN_MODELE) return NextResponse.json({ error: 'trop_lourd' }, { status: 413 });
  const nom = texte(formulaire.get('nom')) || fichier.name.replace(/\.docx$/i, '');
  try {
    const id = await deposerUnModele(
      baseSis(),
      garde.adresse.split('@')[1] ?? '',
      { nom: fichier.name, octets: new Uint8Array(await fichier.arrayBuffer()) },
      { nom, organismeId: idOuRien(formulaire.get('organismeId')), enseignantId: idOuRien(formulaire.get('enseignantId')) },
      garde.adresse
    );
    await trace(garde, id, `déposé « ${nom} »`);
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    return refusDesRecommandations(error);
  }
}

export async function PATCH(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN, 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = texte(corps.id);
  const nom = texte(corps.nom);
  if (!id || !nom) return NextResponse.json({ error: 'champs_manquants' }, { status: 400 });
  try {
    await modifierUnModele(baseSis(), id, { nom, organismeId: idOuRien(corps.organismeId), enseignantId: idOuRien(corps.enseignantId) });
    await trace(verdict.garde, id, `retouché « ${nom} »`);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return refusDesRecommandations(error);
  }
}

export async function DELETE(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN, 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const id = request.nextUrl.searchParams.get('id') ?? '';
  try {
    await retirerUnModele(baseSis(), verdict.garde.adresse.split('@')[1] ?? '', id);
    await trace(verdict.garde, id, 'retiré');
    return NextResponse.json({ ok: true });
  } catch (error) {
    return refusDesRecommandations(error);
  }
}
