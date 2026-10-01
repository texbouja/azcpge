import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { acteurDe, contexteDe } from '@/lib/lms/acces';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { laSeance } from '@/lib/lms/cahier';
import { estDuCahier } from '@/lib/lms/cahier-regles';
import { ajouterLaPiece, retirerLaPiece } from '@/lib/lms/cahier-pieces';
import { echec } from '@/lib/lms/reponses';

/**
 * **Les pièces d'une entrée du cahier** (chantier 0.25) — une photo du
 * manuscrit, un PDF. Le navigateur dépose le fichier (`Blob/upload`), la
 * route le range dans le dossier du professeur.
 *
 * POST `{ blobId, nom, type }` — ajoute ; DELETE `?piece=<id>` — retire.
 * Le professeur du cours seul ; les autres reçoivent 404.
 */
type Contexte = { params: Promise<{ seanceId: string }> };

/** Ce qu'une pièce peut être : ce que la planche accepte déjà (0.22). */
const TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/heic', 'image/heif']);

async function charger(request: NextRequest, seanceId: string) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return { reponse: verdict.reponse } as const;
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) } as const;
  const moi = await personneParAdresse(acteur.base, acteur.adresse);
  const seance = await laSeance(acteur.base, seanceId);
  if (!seance || !estDuCahier(seance.type) || !moi || seance.tenantId !== moi) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) } as const;
  return { acteur, seance, role: verdict.garde.session.roles[0] ?? 'inconnu' } as const;
}

export async function POST(request: NextRequest, contexte: Contexte) {
  const { seanceId } = await contexte.params;
  try {
    const c = await charger(request, seanceId);
    if ('reponse' in c) return c.reponse;
    const { acteur, seance, role } = c;
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const blobId = typeof corps.blobId === 'string' ? corps.blobId : '';
    const nom = typeof corps.nom === 'string' ? corps.nom.trim().slice(0, 200) : '';
    const type = typeof corps.type === 'string' ? corps.type : '';
    if (!blobId || !nom) return NextResponse.json({ error: 'fichier_absent' }, { status: 400 });
    if (!TYPES.has(type)) return NextResponse.json({ error: 'fichier_non_pris' }, { status: 400 });
    const id = await ajouterLaPiece(contexteDe(acteur), seanceId, acteur.adresse, { blobId, nom, type }, seance.debut.slice(0, 10));
    await tracer({ sujet: acteur.adresse, role, genre: 'ecriture', objet: 'cahier', objetId: seanceId, detail: `pièce ${nom}` });
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    return echec(error);
  }
}

export async function DELETE(request: NextRequest, contexte: Contexte) {
  const { seanceId } = await contexte.params;
  try {
    const c = await charger(request, seanceId);
    if ('reponse' in c) return c.reponse;
    const { acteur, role } = c;
    const piece = request.nextUrl.searchParams.get('piece') ?? '';
    if (!(await retirerLaPiece(contexteDe(acteur), seanceId, piece))) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    await tracer({ sujet: acteur.adresse, role, genre: 'ecriture', objet: 'cahier', objetId: seanceId, detail: `pièce retirée ${piece}` });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
