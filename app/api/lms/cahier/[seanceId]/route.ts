import { NextRequest, NextResponse } from 'next/server';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { acteurDe } from '@/lib/lms/acces';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { ecrireLEntree, laSeance } from '@/lib/lms/cahier';
import { estDuCahier, lireLEntree } from '@/lib/lms/cahier-regles';
import { echec } from '@/lib/lms/reponses';

/**
 * PUT /api/lms/cahier/<séance> `{ mode, notions, travail, travailPour }` —
 * **écrit l'entrée d'une séance** (chantier 0.25). Seul le professeur du cours l'écrit ;
 * l'entrée est visible aussitôt, et reste modifiable (Sadik, 1ᵉʳ oct.). Les
 * autres reçoivent 404 : la séance d'un autre n'est pas à portée d'écriture.
 */
type Contexte = { params: Promise<{ seanceId: string }> };

export async function PUT(request: NextRequest, contexte: Contexte) {
  const { seanceId } = await contexte.params;
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const acteur = await acteurDe(request, verdict.garde);
    if (!acteur) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    const moi = await personneParAdresse(acteur.base, acteur.adresse);
    const seance = await laSeance(acteur.base, seanceId);
    if (!seance || !estDuCahier(seance.type) || !moi || seance.tenantId !== moi) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const lu = lireLEntree((await request.json().catch(() => ({}))) as Record<string, unknown>);
    if ('raison' in lu) return NextResponse.json({ error: lu.raison }, { status: 400 });
    await ecrireLEntree(acteur.base, seanceId, lu.entree, acteur.adresse);
    // L'entrée s'enregistre au fil de la saisie : on trace sa naissance, pas
    // chaque frappe ; la dernière modification se lit dans l'entrée.
    if (!seance.entree)
      await tracer({
        sujet: acteur.adresse,
        role: verdict.garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'cahier',
        objetId: seanceId,
        detail: `${seance.debut.slice(0, 16)} ${seance.classeId} ${seance.matiereId ?? ''}`
      });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
