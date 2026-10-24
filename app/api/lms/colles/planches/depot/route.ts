import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { collesDepots } from '@/db/schema';
import { tracer } from '@/lib/sis/trace';
import { colleurDuCreneau } from '@/lib/lms/planche-route';
import { laColle } from '@/lib/lms/planche';
import { deposer, DepotRefuse, retirerDuDepot, seanceClose, TYPES_PRIS } from '@/lib/lms/depot';
import { partagerLesCollesALaDirection } from '@/lib/lms/publication';
import { lundiDe } from '@/lib/sis/colles-dates';
import { echec } from '@/lib/lms/reponses';

/**
 * POST / DELETE /api/lms/colles/planches/depot — **le dépôt de la séance**
 * (chantier 0.22.9) : les fichiers d'une colle, communs à ses planches, au
 * colleur du créneau seul. Le fichier arrive déjà téléversé (son blob), comme
 * une pièce du LMS ; il se range dans `Colles/<classe>/<semaine>/`.
 * Colle close, le dépôt est gelé.
 */
const texte = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const semaineLue = (v: unknown) => {
  const s = texte(v, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && lundiDe(s) === s ? s : null;
};

export async function POST(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const creneauId = texte(corps.creneauId, 100);
    const semaine = semaineLue(corps.semaine);
    if (!semaine) return NextResponse.json({ error: 'semaine_invalide' }, { status: 400 });
    const fichier = {
      blobId: texte(corps.blobId, 200),
      nom: texte(corps.nom, 200),
      type: texte(corps.type, 100),
      taille: typeof corps.taille === 'number' && Number.isFinite(corps.taille) ? Math.round(corps.taille) : null
    };
    if (!fichier.blobId || !fichier.nom.trim()) return NextResponse.json({ error: 'fichier_invalide' }, { status: 400 });
    if (!TYPES_PRIS.test(fichier.type)) return NextResponse.json({ error: 'fichier_non_pris' }, { status: 400 });

    const c = await colleurDuCreneau(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;
    const colle = await laColle(c.acteur.base, creneauId, semaine);
    if (!colle) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    if (await seanceClose(c.acteur.base, creneauId, semaine)) return NextResponse.json({ error: 'depot_gele' }, { status: 409 });

    const pose = await deposer(c.acteur, { creneauId, semaine, classe: colle.classe }, fichier);
    // La direction lit le dossier des colles dès le dépôt (0.22.2, lot 7).
    await partagerLesCollesALaDirection(c.acteur).catch(() => undefined);
    await tracer({
      sujet: c.acteur.adresse,
      role: c.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'depot_de_colle',
      objetId: `${creneauId}|${semaine}`,
      detail: `déposé : ${pose.nom}`
    });
    return NextResponse.json({ id: pose.id, nom: pose.nom, type: pose.type, taille: pose.taille });
  } catch (error) {
    if (error instanceof DepotRefuse) return NextResponse.json({ error: error.code }, { status: 409 });
    return echec(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const p = request.nextUrl.searchParams;
    const creneauId = p.get('creneau') ?? '';
    const id = p.get('id') ?? '';
    const c = await colleurDuCreneau(request, creneauId);
    if ('reponse' in c) return c.reponse;
    const [depot] = await c.acteur.base
      .select()
      .from(collesDepots)
      .where(and(eq(collesDepots.id, id), eq(collesDepots.creneauId, creneauId)))
      .limit(1);
    if (!depot) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

    await retirerDuDepot(c.acteur, depot);
    await tracer({
      sujet: c.acteur.adresse,
      role: c.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'depot_de_colle',
      objetId: `${creneauId}|${depot.semaine}`,
      detail: `retiré : ${depot.nom}`
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof DepotRefuse) return NextResponse.json({ error: error.code }, { status: 409 });
    return echec(error);
  }
}
