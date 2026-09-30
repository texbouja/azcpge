/**
 * **Les colles d'une classe — les moyennes, comme *Moyennes* le fait pour les
 * DS** (chantier 0.22, lot 9).
 *
 * Son droit à lui (`colles`, consulter — 0081 ; l'élève ne l'a pas), la même limite que *Moyennes* : la classe
 * (règle 29). Qui tient le temps voit toutes les classes ; un professeur,
 * celles où il enseigne. La moyenne ne se sert pas : elle se calcule dans la
 * page, trimestre par trimestre, avec le même calcul que la fiche
 * (`colles-moyenne.ts`).
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, inscriptions, personnes, trimestres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { collesDesEleves } from '@/lib/sis/colles-suivi';
import { nomAffiche } from '@/lib/sis/noms';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'colles', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const base = baseSis();
    const configuration = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));
    const portee = await porteeDeLaPersonne(base, verdict.garde.adresse, tientLeTemps(verdict.garde));

    // La classe entière à qui tient le temps ou y enseigne ; l'élève lit ses
    // colles sur sa fiche, pas ici.
    const ids = portee.toutes
      ? portee.classes.map((c) => c.id)
      : [...new Set(portee.liens.filter((l) => l.nature !== 'etudie').map((l) => l.classeId))];

    const [lesClasses, bornes, inscrits] = await Promise.all([
      ids.length ? base.select({ id: classes.id, nom: classes.nom }).from(classes).where(inArray(classes.id, ids)).orderBy(asc(classes.nom)) : [],
      base.select({ rang: trimestres.rang, debut: trimestres.debut, fin: trimestres.fin }).from(trimestres).where(eq(trimestres.annee, annee)).orderBy(asc(trimestres.rang)),
      ids.length
        ? base
            .select({ classeId: inscriptions.classeId, personneId: personnes.id, nom: personnes.nom, prenom: personnes.prenom })
            .from(inscriptions)
            .innerJoin(personnes, eq(personnes.id, inscriptions.personneId))
            .where(and(inArray(inscriptions.classeId, ids), eq(inscriptions.annee, annee)))
            .orderBy(asc(personnes.nom), asc(personnes.prenom))
        : []
    ]);

    const colles = await collesDesEleves(base, { annee, eleveIds: inscrits.map((i) => i.personneId) });

    return NextResponse.json({
      annee,
      trimestres: bornes.map((b) => ({ rang: b.rang, debut: String(b.debut).slice(0, 10), fin: String(b.fin).slice(0, 10) })),
      classes: lesClasses.map((c) => ({
        ...c,
        eleves: inscrits
          .filter((i) => i.classeId === c.id)
          .map((i) => ({ personneId: i.personneId, eleve: nomAffiche(i.prenom, i.nom), matieres: colles.get(i.personneId) ?? [] }))
      }))
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }
    logger.error('SIS : les colles ne se sont pas lues', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
