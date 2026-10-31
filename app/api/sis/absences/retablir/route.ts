import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { presences, seances } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { dansLaPortee, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

/**
 * POST /api/sis/absences/retablir — **défaire une levée** (chantier 0.96) :
 * l'absence que `DELETE /api/sis/absences/[id]` vient d'effacer revient,
 * telle que cette route l'a rendue — son état, son motif, son justificatif.
 *
 * Le même droit que la levée (`justifier`), la même portée ; et rien ne
 * s'écrase : si l'élève a été repointé entre-temps, la ligne de l'appel
 * l'emporte.
 */
const texte = (v: unknown) => (typeof v === 'string' && v ? v : null);
const instant = (v: unknown) => {
  const d = typeof v === 'string' ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'absences', 'justifier', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const a = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = texte(a.id);
  const seanceId = texte(a.seanceId);
  const personneId = texte(a.personneId);
  const constateeLe = instant(a.constateeLe);
  if (!id || !seanceId || !personneId || !constateeLe || a.presence !== 'absent') return NextResponse.json({ error: 'saisie_invalide' }, { status: 400 });

  try {
    const base = baseSis();
    const [seance] = await base.select({ classeId: seances.classeId }).from(seances).where(eq(seances.id, seanceId)).limit(1);
    if (!seance) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));
    if (!dansLaPortee(portee, seance.classeId)) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    const [deja] = await base.select({ id: presences.id }).from(presences).where(and(eq(presences.seanceId, seanceId), eq(presences.personneId, personneId))).limit(1);
    if (deja) return NextResponse.json({ error: 'deja_repointe' }, { status: 409 });

    await base.insert(presences).values({
      id,
      seanceId,
      personneId,
      presence: 'absent',
      constateePar: texte(a.constateePar),
      constateeLe,
      etat: a.etat === 'justifiee' ? 'justifiee' : 'constatee',
      justifieePar: texte(a.justifieePar),
      justifieeLe: instant(a.justifieeLe),
      dateJustificatif: texte(a.dateJustificatif),
      motif: texte(a.motif)
    });
    await tracer({ sujet: garde.adresse, role: garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'absence', objetId: id, detail: 'levée annulée' });
    return NextResponse.json({ retablie: true });
  } catch (error) {
    logger.error('SIS : l’absence ne s’est pas rétablie', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
