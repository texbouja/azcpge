import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, devoirs, notes, periodes, personnes, trimestres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { notesDuDevoirColles } from '@/lib/sis/devoir-colles';
import { nomAffiche } from '@/lib/sis/noms';
import { logger } from '@/lib/logger';

/**
 * GET /api/sis/devoirs/[id]/colles — **les élèves d'un devoir « Colles » sans
 * note de colle** (0.22, lot 7.1) : la moyenne manque sur le trimestre, et la
 * direction leur pose une note (Sadik, 30 sept.). À la direction et à
 * l'administrateur applicatif seuls ; pour tout autre, rien (404).
 */
export async function GET(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'notes', 'saisir', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const roles = verdict.garde.session.roles;
  if (!roles.includes('superStaff') && !roles.includes('admin')) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
  const { id } = await contexte.params;

  try {
    const base = baseSis();
    const [devoir] = await base
      .select({ id: devoirs.id, periodeId: devoirs.periodeId, source: devoirs.source, jour: periodes.debutLe, matiereId: periodes.matiereId, annee: periodes.annee })
      .from(devoirs)
      .innerJoin(periodes, eq(periodes.id, devoirs.periodeId))
      .where(eq(devoirs.id, id))
      .limit(1);
    if (!devoir || devoir.source !== 'colles') return NextResponse.json({ error: 'introuvable' }, { status: 404 });

    const bornes = await base.select({ debut: trimestres.debut, fin: trimestres.fin, rang: trimestres.rang }).from(trimestres).where(eq(trimestres.annee, devoir.annee));
    const { eleves, moyennes } = await notesDuDevoirColles(base, devoir, devoir.annee, bornes);
    const sansMoyenne = eleves.filter((e) => (moyennes.get(e.personneId) ?? null) === null);
    const ids = sansMoyenne.map((e) => e.personneId);
    const [noms, posees, lesClasses] = ids.length
      ? await Promise.all([
          base.select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom }).from(personnes).where(inArray(personnes.id, ids)).orderBy(asc(personnes.nom)),
          base.select({ personneId: notes.personneId, valeur: notes.valeur }).from(notes).where(and(eq(notes.devoirId, id), inArray(notes.personneId, ids))),
          base.select({ id: classes.id, nom: classes.nom }).from(classes).where(inArray(classes.id, [...new Set(sansMoyenne.map((e) => e.classeId))]))
        ])
      : [[], [], []];

    return NextResponse.json({
      notees: eleves.length - sansMoyenne.length,
      sansNote: noms.map((n) => ({
        personneId: n.id,
        eleve: nomAffiche(n.prenom, n.nom),
        classe: lesClasses.find((c) => c.id === sansMoyenne.find((e) => e.personneId === n.id)?.classeId)?.nom ?? '',
        note: posees.find((p) => p.personneId === n.id)?.valeur ?? null
      }))
    });
  } catch (error) {
    logger.error('SIS : les notes du devoir « Colles » ne se sont pas lues', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
