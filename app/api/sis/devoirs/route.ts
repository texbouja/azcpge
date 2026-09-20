/**
 * GET /api/sis/devoirs — ce qui est programmé, et ce qui est corrigé.
 *
 * Un devoir n'est pas saisi ici : il **naît dans l'agenda** (règle 6), et cet
 * écran le lit. C'est pour cela qu'il n'y a pas de POST — une seconde porte
 * d'entrée ferait deux sources pour les mêmes classes, et elles finiraient par
 * se contredire.
 *
 * **Le trimestre ne se lit pas en base, il se déduit** de la date (règle 8) :
 * les trimestres couvrent l'année sans trou, la déduction est donc totale.
 *
 * **La portée décide de ce qu'on voit.** Un professeur voit les devoirs de ses
 * classes, un élève ceux de la sienne — par le tableau des liens (règle 21),
 * jamais par une déduction du rôle.
 */
import { NextRequest, NextResponse } from 'next/server';
import { asc, eq, inArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, devoirs, matieres, notes, periodes, periodesClasses, trimestres } from '@/db/schema';
import { sql } from 'drizzle-orm';
import { exigerEcran } from '@/lib/sis/garde';
import { etendueSurLaClasse, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { trimestreDuJour } from '@/lib/sis/devoir';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'notes', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  try {
    const base = baseSis();
    // Le jour du centre, pas celui de la machine : l'année scolaire bascule le
    // 1er septembre, et une heure d'écart la ferait basculer la veille.
    const configuration = await lireLaConfiguration(base);
    const annee = anneeScolaire(jourDuCentre(new Date(), configuration.fuseau));

    const portee = await porteeDeLaPersonne(base, verdict.garde.adresse, tientLeTemps(verdict.garde));
    const tableau = await liensDeLEcran(base, 'notes');

    // Les classes que cette personne regarde sur **cet** écran — pas celles
    // que sa portée lui donne en général.
    const siennes = portee.toutes
      ? null
      : portee.classes
          .filter((c) => etendueSurLaClasse(tableau, portee, c.id, 'notes', 'consulter') !== null)
          .map((c) => c.id);

    if (siennes && siennes.length === 0) {
      return NextResponse.json({ devoirs: [], sansPortee: true });
    }

    const lignes = await base
      .select({
        id: devoirs.id,
        periodeId: devoirs.periodeId,
        libelle: periodes.libelle,
        jour: periodes.debutLe,
        heureDebut: periodes.heureDebut,
        heureFin: periodes.heureFin,
        annee: periodes.annee,
        matiere: matieres.nom,
        matiereCourt: matieres.nomCourt,
        matiereId: periodes.matiereId,
        bareme: devoirs.bareme,
        coefficient: devoirs.coefficient
      })
      .from(devoirs)
      .innerJoin(periodes, eq(periodes.id, devoirs.periodeId))
      .leftJoin(matieres, eq(matieres.id, periodes.matiereId))
      .where(eq(periodes.annee, annee))
      .orderBy(asc(periodes.debutLe));

    const ids = lignes.map((l) => l.periodeId);

    const cibles = ids.length
      ? await base
          .select({ periodeId: periodesClasses.periodeId, classeId: classes.id, classe: classes.nom })
          .from(periodesClasses)
          .innerJoin(classes, eq(classes.id, periodesClasses.classeId))
          .where(inArray(periodesClasses.periodeId, ids))
      : [];

    const comptes = lignes.length
      ? await base
          .select({ devoirId: notes.devoirId, combien: sql<number>`count(*)::int` })
          .from(notes)
          .where(
            inArray(
              notes.devoirId,
              lignes.map((l) => l.id)
            )
          )
          .groupBy(notes.devoirId)
      : [];

    const parDevoir = new Map(comptes.map((c) => [c.devoirId, c.combien]));

    const bornes = await base
      .select({ id: trimestres.id, rang: trimestres.rang, debut: trimestres.debut, fin: trimestres.fin })
      .from(trimestres)
      .where(eq(trimestres.annee, annee))
      .orderBy(asc(trimestres.rang));

    const vus = lignes
      .map((l) => {
        const classesVisees = cibles.filter((c) => c.periodeId === l.periodeId);
        const trimestre = trimestreDuJour(l.jour, bornes);

        return {
          ...l,
          classes: classesVisees.map((c) => c.classe),
          classeIds: classesVisees.map((c) => c.classeId),
          /** Déduit, jamais stocké : `null` veut dire « hors année scolaire ». */
          trimestre: trimestre?.rang ?? null,
          notes: parDevoir.get(l.id) ?? 0
        };
      })
      // **Hors portée, on ne montre pas.** Un devoir dont aucune classe ne
      // regarde la personne n'a pas à figurer dans sa liste.
      .filter((d) => !siennes || d.classeIds.some((c) => siennes.includes(c)));

    return NextResponse.json({
      annee,
      devoirs: vus,
      peutSaisir: verdict.garde.peut('notes', 'saisir'),
      peutRectifier: verdict.garde.peut('notes', 'rectifier')
    });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) {
      return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    }

    logger.error('SIS : les devoirs ne se sont pas lus', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
