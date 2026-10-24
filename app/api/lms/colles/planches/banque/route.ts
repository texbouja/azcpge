import { NextRequest, NextResponse } from 'next/server';
import { colleurDuCreneau } from '@/lib/lms/planche-route';
import { laColle } from '@/lib/lms/planche';
import { copierDeLaBanque } from '@/lib/lms/banque';
import { seanceClose } from '@/lib/lms/depot';
import { liensDeBanque } from '@/lib/sis/banque';
import { lundiDe } from '@/lib/sis/colles-dates';
import { echec } from '@/lib/lms/reponses';

/**
 * POST /api/lms/colles/planches/banque — **copier une planche de la banque**
 * dans une planche de colle (chantier 0.30), au geste de l'éditeur : le lien
 * `![[Nom#Planche N]]` rend le texte à mettre à sa place, et ses images
 * entrent au dépôt de la séance. Au colleur du créneau seul.
 */
export async function POST(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const creneauId = typeof corps.creneauId === 'string' ? corps.creneauId.slice(0, 100) : '';
    const semaine = typeof corps.semaine === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(corps.semaine) && lundiDe(corps.semaine) === corps.semaine ? corps.semaine : null;
    const lien = typeof corps.lien === 'string' ? corps.lien.slice(0, 300) : '';
    if (!semaine) return NextResponse.json({ error: 'semaine_invalide' }, { status: 400 });
    if (liensDeBanque(lien).length !== 1) return NextResponse.json({ error: 'lien_invalide' }, { status: 400 });

    const c = await colleurDuCreneau(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;
    const colle = await laColle(c.acteur.base, creneauId, semaine);
    if (!colle) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    if (await seanceClose(c.acteur.base, creneauId, semaine)) return NextResponse.json({ error: 'depot_gele' }, { status: 409 });

    const copie = await copierDeLaBanque(c.acteur, { creneauId, semaine, classe: colle.classe }, lien);
    if (copie.markdown === lien) return NextResponse.json({ error: 'planche_inconnue' }, { status: 404 });
    return NextResponse.json({ texte: copie.markdown, deposes: copie.deposes.map((d) => ({ id: d.id, nom: d.nom, type: d.type, taille: d.taille, blobId: d.blobId })) });
  } catch (error) {
    return echec(error);
  }
}
