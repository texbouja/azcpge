/**
 * **Les pièces de la carte TIPE** (chantier 0.90, lot 7).
 *
 * GET `?eleve=` : ses pièces — l'élève, son encadrant, la direction.
 * POST `{ blobId, nom, type, taille }` : l'élève dépose ce qu'il a téléversé.
 * DELETE `?piece=` : l'élève retire une pièce.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { echec } from '@/lib/lms/reponses';
import { ECRAN_DU_SUIVI, litLaCarte, regardDuCompte } from '@/lib/sis/tipe-regard';
import { deposer, PieceRefusee, piecesDe, retirer } from '@/lib/sis/tipe-pieces';
import { tracer } from '@/lib/sis/trace';

const texte = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const refus = (e: unknown) => (e instanceof PieceRefusee ? NextResponse.json({ error: e.code }, { status: 409 }) : echec(e));

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN_DU_SUIVI, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const base = baseSis();
    const r = await regardDuCompte(base, verdict.garde);
    const eleve = request.nextUrl.searchParams.get('eleve') ?? '';
    if (!(await litLaCarte(base, r, eleve))) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    return NextResponse.json(await piecesDe(base, r.annee, eleve, verdict.garde.adresse.split('@')[1] ?? ''));
  } catch (error) {
    return refus(error);
  }
}

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN_DU_SUIVI, 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const creds = await getStalwartCredentials(request);
  if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const blobId = texte(corps.blobId);
  const nom = texte(corps.nom).slice(0, 200);
  if (!blobId || !nom) return NextResponse.json({ error: 'champs_manquants' }, { status: 400 });
  try {
    const base = baseSis();
    const r = await regardDuCompte(base, verdict.garde);
    if (r.vue !== 'eleve' || !r.moi) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const taille = typeof corps.taille === 'number' && Number.isFinite(corps.taille) ? Math.round(corps.taille) : null;
    const id = await deposer(base, creds, r.annee, r.moi, { blobId, nom, type: texte(corps.type) || null, taille });
    await tracer({ sujet: verdict.garde.adresse, role: verdict.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'tipe', objetId: r.moi, detail: `TIPE : pièce déposée « ${nom} »` });
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    return refus(error);
  }
}

export async function DELETE(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN_DU_SUIVI, 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const creds = await getStalwartCredentials(request);
  if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  try {
    const base = baseSis();
    const r = await regardDuCompte(base, verdict.garde);
    if (r.vue !== 'eleve' || !r.moi) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    await retirer(base, creds, r.annee, r.moi, request.nextUrl.searchParams.get('piece') ?? '');
    await tracer({ sujet: verdict.garde.adresse, role: verdict.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'tipe', objetId: r.moi, detail: 'TIPE : pièce retirée' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return refus(error);
  }
}
