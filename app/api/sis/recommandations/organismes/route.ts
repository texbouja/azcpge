/**
 * **Les organismes** à qui l'on écrit (chantier 0.97, lot 2) — la direction.
 *
 * POST `{ nom }`, PATCH `{ id, nom }`, DELETE `?id=` — refusé tant qu'un
 * modèle le vise.
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { recoModeles, recoOrganismes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { ECRAN_DES_RECOMMANDATIONS as ECRAN, refusDesRecommandations, texte } from '@/lib/sis/recommandations-reponses';
import { tracer } from '@/lib/sis/trace';

const trace = (garde: { adresse: string; session: { roles: string[] } }, objetId: string, detail: string) =>
  tracer({ sujet: garde.adresse, role: garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'recommandation_organisme', objetId, detail });

/** Un nom déjà pris (sans casse) : l'index unique le refuse. */
const doublon = (error: unknown) => error instanceof Error && /reco_organismes_nom|duplicate key/i.test(`${error.message} ${(error as { cause?: Error }).cause?.message ?? ''}`);

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN, 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const nom = texte(((await request.json().catch(() => ({}))) as Record<string, unknown>).nom, 160);
  if (!nom) return NextResponse.json({ error: 'champs_manquants' }, { status: 400 });
  try {
    const id = crypto.randomUUID();
    await baseSis().insert(recoOrganismes).values({ id, nom, creePar: verdict.garde.adresse });
    await trace(verdict.garde, id, `ajouté « ${nom} »`);
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    if (doublon(error)) return NextResponse.json({ error: 'organisme_existant' }, { status: 409 });
    return refusDesRecommandations(error);
  }
}

export async function PATCH(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN, 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = texte(corps.id);
  const nom = texte(corps.nom, 160);
  if (!id || !nom) return NextResponse.json({ error: 'champs_manquants' }, { status: 400 });
  try {
    const r = await baseSis().update(recoOrganismes).set({ nom }).where(eq(recoOrganismes.id, id)).returning({ id: recoOrganismes.id });
    if (!r.length) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    await trace(verdict.garde, id, `renommé « ${nom} »`);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (doublon(error)) return NextResponse.json({ error: 'organisme_existant' }, { status: 409 });
    return refusDesRecommandations(error);
  }
}

export async function DELETE(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN, 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const id = request.nextUrl.searchParams.get('id') ?? '';
  try {
    const base = baseSis();
    if ((await base.select({ id: recoModeles.id }).from(recoModeles).where(eq(recoModeles.organismeId, id)).limit(1)).length) {
      return NextResponse.json({ error: 'organisme_employe' }, { status: 409 });
    }
    const r = await base.delete(recoOrganismes).where(eq(recoOrganismes.id, id)).returning({ id: recoOrganismes.id });
    if (!r.length) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    await trace(verdict.garde, id, 'retiré');
    return NextResponse.json({ ok: true });
  } catch (error) {
    return refusDesRecommandations(error);
  }
}
