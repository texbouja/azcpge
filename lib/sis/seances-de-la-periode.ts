/**
 * **Les séances qu'une période pose, et qu'elle retire.**
 *
 * Extrait de la route d'intégration, où ce code était né pour le bouton
 * *intégrer à l'EDT*. Il sert désormais aussi à la **publication d'un
 * devoir** : publier pose les séances du même geste (règle 32), parce qu'un
 * devoir sans séance ne peut pas être surveillé — pas de séance, pas d'appel,
 * pas d'absence, et l'élève qui ne compose pas n'existe nulle part.
 *
 * Deux appelants, une seule écriture : deux copies auraient divergé au
 * premier changement d'horaire.
 */
import { and, eq, isNotNull, not, or, sql, type SQL } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { periodes, periodesClasses, seances } from '@/db/schema';
import { jourDecale } from '@/lib/sis/recurrence';
import { cohortesParNom } from '@/lib/sis/groupes-de-colle';

type Tx = Parameters<Parameters<ReturnType<typeof baseSis>['transaction']>[0]>[0];

export interface PeriodeAPoser {
  id: string;
  type: string;
  annee: string;
  debutLe: string;
  finLe: string;
  heureDebut: string;
  heureFin: string;
  /** La salle de ses séances (0.03.10) ; vide, aucune. */
  salle?: string | null;
}

/**
 * **Ce qui a servi** (0.03.2) : un appel, une absence, une entrée du cahier,
 * ou un réaménagement — le même test que le calcul du temps. Une absence
 * posée sans appel validé (une feuille TIPE sur deux) ne part pas avec sa
 * séance, et une entrée du cahier ne fait plus échouer le geste.
 */
export const aServi = or(
  isNotNull(seances.appelLe),
  eq(seances.detachee, true),
  sql`EXISTS (SELECT 1 FROM cahier_entrees ce WHERE ce.seance_id = ${seances.id})`,
  sql`EXISTS (SELECT 1 FROM presences pr WHERE pr.seance_id = ${seances.id})`
) as SQL;

/** Retire les séances qu'une période a posées, **sauf celles qui ont servi**. */
export async function retirerLesSeances(tx: Tx, periodeId: string): Promise<number> {
  const gardees = await tx.select({ id: seances.id }).from(seances).where(and(eq(seances.periodeId, periodeId), aServi));

  await tx.delete(seances).where(and(eq(seances.periodeId, periodeId), not(aServi)));

  // Ce qui a servi survit, détaché de la période qui l'a posé.
  await tx.update(seances).set({ periodeId: null, detachee: true }).where(eq(seances.periodeId, periodeId));

  return gardees.length;
}

/**
 * **Fait descendre une séance par jour et par classe**, de la date de début à
 * celle de fin, aux heures de la période.
 *
 * **La nature descend, elle ne se traduit pas** : écrire `preparation` pour
 * tout — un DS, des vacances, un conseil — perdrait l'information au passage,
 * et la grille recevrait une séance sans matière et sans nom.
 *
 * **La matière descend aussi**, quand la période en porte une. Sans elle, la
 * séance d'un DS serait muette à l'emploi du temps, et la feuille d'appel ne
 * saurait pas de quoi elle parle.
 *
 * Rend le nombre de séances posées. Les heures restent **murales** : un jour
 * s'ajoute en arithmétique de calendrier, aucune date ne devient un instant.
 */
export async function poserLesSeances(
  tx: Tx,
  periode: PeriodeAPoser,
  matiereId: string | null
): Promise<number> {
  const visees = await tx
    .select({ classeId: periodesClasses.classeId })
    .from(periodesClasses)
    .where(eq(periodesClasses.periodeId, periode.id));

  const aPoser: Array<typeof seances.$inferInsert> = [];

  for (let jour = periode.debutLe; jour <= periode.finLe; jour = jourDecale(jour, 1)) {
    for (const { classeId } of visees) {
      aPoser.push({
        id: crypto.randomUUID(),
        type: periode.type,
        annee: periode.annee,
        classeId,
        matiereId,
        debut: `${jour} ${periode.heureDebut}:00`,
        fin: `${jour} ${periode.heureFin}:00`,
        salle: periode.salle ?? null,
        periodeId: periode.id
      });
    }
  }

  if (aPoser.length > 0) await tx.insert(seances).values(aPoser);

  await tx.update(periodes).set({ etat: 'integree', integreeLe: new Date() }).where(eq(periodes.id, periode.id));

  return aPoser.length;
}

export interface RattrapageAPoser extends PeriodeAPoser {
  classeId: string;
  matiereId: string;
  groupes: string[];
  colleurId: string;
  salle: string | null;
}

/**
 * **Un rattrapage publié descend en séances `colle`**, une par groupe
 * (chantier 0.22, lot 4) : la colle est une séance, et c'est ainsi qu'il
 * gagne l'emploi du temps, la feuille d'appel de son groupe, le Calendrier
 * de la classe et *Ma semaine*. Un seul groupe par séance, comme les colles
 * du colloscope. Rend le nombre de séances posées.
 */
export async function poserLeRattrapage(tx: Tx, r: RattrapageAPoser): Promise<number> {
  if (!r.groupes.length) return 0;
  const parNom = await cohortesParNom(tx, r.classeId, r.annee);
  await tx.insert(seances).values(
    r.groupes.map((groupeColle) => ({
      id: crypto.randomUUID(),
      type: 'colle',
      annee: r.annee,
      classeId: r.classeId,
      matiereId: r.matiereId,
      debut: `${r.debutLe} ${r.heureDebut}:00`,
      fin: `${r.debutLe} ${r.heureFin}:00`,
      salle: r.salle,
      colleurId: r.colleurId,
      cohorteId: parNom.get(groupeColle) ?? null,
      periodeId: r.id
    }))
  );
  return r.groupes.length;
}

