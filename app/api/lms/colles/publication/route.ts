import { NextRequest, NextResponse } from 'next/server';
import { tracer } from '@/lib/sis/trace';
import { laColleEvaluee } from '@/lib/lms/planche-route';
import { completer, publier, type Completion } from '@/lib/lms/publication';
import { echec } from '@/lib/lms/reponses';

/**
 * POST /api/lms/colles/publication { creneauId, semaine, enonce } — **le
 * colleur publie les rapports d'une colle close** (0.22.2, lot 4), quand il
 * le juge bon. `enonce` coché : le rapport est complet, l'énoncé à l'écran,
 * le PDF parti. Au colleur du créneau seul (404 pour tout autre).
 */
export async function POST(request: NextRequest) {
  try {
    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const creneauId = typeof corps.creneauId === 'string' ? corps.creneauId : '';
    const semaine = typeof corps.semaine === 'string' ? corps.semaine : '';
    const enonce = corps.enonce === true;
    const c = await laColleEvaluee(request, creneauId, semaine);
    if ('reponse' in c) return c.reponse;
    if (c.etat !== 'close') return NextResponse.json({ error: 'evaluation_ouverte' }, { status: 409 });

    await publier(c.acteur, creneauId, semaine, enonce);
    const completion: Completion | null = enonce ? await completer(c.acteur, c.colle, c.grille, creneauId, semaine) : null;
    await tracer({
      sujet: c.acteur.adresse,
      role: c.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'rapport_de_colle',
      objetId: `${creneauId}|${semaine}`,
      detail: `publié${enonce ? `, complet : ${completion?.envoyes.length ?? 0} envoyé(s)${completion?.echecs.length ? `, ${completion.echecs.length} échec(s)` : ''}` : ', sans énoncé'}`
    });
    return NextResponse.json({ ok: true, completion });
  } catch (error) {
    return echec(error);
  }
}
