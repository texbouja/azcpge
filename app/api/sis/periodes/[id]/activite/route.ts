import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { periodes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { NATURE_DE_L_ACTIVITE } from '@/lib/sis/natures';
import { logger } from '@/lib/logger';

/**
 * PUT /api/sis/periodes/:id/activite { publier } — **publier une épreuve
 * d'activité** (chantier 0.20.10 ; Sadik, 15 nov. 2026). Intégrée, elle est
 * dans l'emploi du temps ; publiée, ses séances entrent aussi dans *Mes
 * tâches* — les documents à publier, l'appel — et dans *Absences*, comme un
 * devoir publié entre dans *Devoirs*. Seule une épreuve intégrée se publie.
 */
export async function PUT(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'agenda', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const { id } = await contexte.params;
  const corps = (await request.json().catch(() => ({}))) as { publier?: unknown };
  const publier = corps.publier !== false;

  try {
    const base = baseSis();
    const [p] = await base.select({ type: periodes.type, etat: periodes.etat, libelle: periodes.libelle }).from(periodes).where(eq(periodes.id, id)).limit(1);
    if (!p || p.type !== NATURE_DE_L_ACTIVITE) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    if (publier && p.etat !== 'integree') return NextResponse.json({ error: 'epreuve_a_integrer' }, { status: 409 });
    await base.update(periodes).set({ publieeLe: publier ? new Date() : null }).where(eq(periodes.id, id));
    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'periode',
      objetId: id,
      detail: `« ${p.libelle} » ${publier ? 'publiée' : 'dépubliée'}`
    });
    return NextResponse.json({ publie: publier });
  } catch (error) {
    logger.error('SIS : l’épreuve d’activité ne s’est pas publiée', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
