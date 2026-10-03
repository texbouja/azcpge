/**
 * **Les colles de l'élève, au SIS** (chantier 0.22.2, lot 1) : sa semaine,
 * et l'historique de ses résultats, matière par matière.
 *
 * Son droit à lui (`mes_colles`, 0097) : l'élève seul, sur ses propres
 * colles — la personne se lit dans la session, jamais dans la requête.
 * L'historique ne porte que la note et le colleur : les observations sont
 * du rapport, que le colleur publie (plan § 3).
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { inscriptions, trimestres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { collesDesEleves } from '@/lib/sis/colles-suivi';
import { fenetresDeLaClasse } from '@/lib/sis/colloscope-en-base';
import { lundiDe, semainesDeColle } from '@/lib/sis/colles-dates';
import { jourDecale } from '@/lib/sis/recurrence';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { collesDeLEleve } from '@/lib/lms/colles';
import { logger } from '@/lib/logger';

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'mes_colles', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const base = baseSis();
    const personneId = await personneParAdresse(base, verdict.garde.adresse);
    if (!personneId) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const configuration = await lireLaConfiguration(base);
    const aujourdhui = jourDuCentre(new Date(), configuration.fuseau);
    const annee = anneeScolaire(aujourdhui);
    const demande = request.nextUrl.searchParams.get('du');
    const lundi = lundiDe(demande && JOUR.test(demande) ? demande : aujourdhui);

    const [semaine, colles, bornes, [inscription]] = await Promise.all([
      collesDeLEleve(base, personneId, lundi, jourDecale(lundi, 7)),
      collesDesEleves(base, { annee, eleveIds: [personneId] }),
      base.select({ rang: trimestres.rang, debut: trimestres.debut, fin: trimestres.fin }).from(trimestres).where(eq(trimestres.annee, annee)).orderBy(asc(trimestres.rang)),
      base.select({ classeId: inscriptions.classeId }).from(inscriptions).where(and(eq(inscriptions.personneId, personneId), eq(inscriptions.annee, annee))).limit(1)
    ]);
    const semaines = inscription
      ? await fenetresDeLaClasse(base, inscription.classeId, annee).then(({ fenetres, retraits }) => semainesDeColle(fenetres, retraits, 1).map((s) => s.lundi))
      : [];

    return NextResponse.json({
      aujourdhui,
      lundi,
      semaine,
      trimestres: bornes.map((b) => ({ rang: b.rang, debut: String(b.debut).slice(0, 10), fin: String(b.fin).slice(0, 10) })),
      semaines,
      matieres: (colles.get(personneId) ?? []).map((m) => ({ ...m, colles: m.colles.map((c) => ({ ...c, observations: null })) }))
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : les colles de l’élève ne se sont pas lues', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
