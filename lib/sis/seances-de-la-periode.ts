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
import { poserLesElevesDesSeances } from '@/lib/sis/eleves-de-la-seance';
import { classesDesEleves, creneauDuRattrapage, groupeDesNommes } from '@/lib/sis/rattrapage-seance';
import { accorderLActivite, activiteDeLEvenement, classesDesMembres, encadrantDeLaMatiere, NATURE_DE_L_ACTIVITE } from '@/lib/sis/activite-agenda';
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
  // Un événement d'activité (0.20.10) : les classes de ses membres à cet instant, et l'activité sur chaque séance —
  // la feuille d'appel, le calendrier et l'emploi du temps de l'élève n'en montrent que les membres.
  const activite = periode.type === NATURE_DE_L_ACTIVITE ? await activiteDeLEvenement(tx, periode.id) : null;
  if (activite) await accorderLActivite(tx, periode.id, activite, await classesDesMembres(tx, activite, periode.annee));
  // Son encadrant dans la matière tient la séance (15 nov. 2026) : l'élève d'un groupe de concentration
  // voit le professeur de son groupe, non celui de sa classe ; c'est lui qui fait l'appel.
  const encadrant = activite && matiereId ? await encadrantDeLaMatiere(tx, activite, matiereId, periode.annee) : null;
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
        periodeId: periode.id,
        cohorteId: activite,
        remplacantId: encadrant
      });
    }
  }

  if (aPoser.length > 0) await tx.insert(seances).values(aPoser);

  await tx.update(periodes).set({ etat: 'integree', integreeLe: new Date() }).where(eq(periodes.id, periode.id));

  return aPoser.length;
}

export interface RattrapageAPoser extends PeriodeAPoser {
  /** Sa première classe : celle de ses groupes G, et du colloscope qui porte son créneau. */
  classeId: string;
  /** Ses classes : plusieurs quand il réunit des élèves nommés de plusieurs classes (0.22.16, lot 4). */
  classeIds?: string[];
  matiereId: string;
  groupes: string[];
  /** Les élèves nommés (0.22.16) : une séance à eux, leur groupe formé pour elle. */
  eleves?: string[];
  colleurId: string;
  salle: string | null;
  /** Qui publie : le groupe des élèves nommés se crée en son nom. */
  par?: string;
}

/**
 * **Un rattrapage publié descend en séances `colle`**, une par groupe
 * (chantier 0.22, lot 4) : la colle est une séance, et c'est ainsi qu'il
 * gagne l'emploi du temps, la feuille d'appel de son groupe, le Calendrier
 * de la classe et *Ma semaine*. Un seul groupe par séance, comme les colles
 * du colloscope. Rend le nombre de séances posées.
 */
export async function poserLeRattrapage(tx: Tx, r: RattrapageAPoser): Promise<number> {
  const parNom = r.groupes.length ? await cohortesParNom(tx, r.classeId, r.annee) : new Map<string, string>();
  // Une séance par groupe G, dans sa classe.
  const groupes: Array<{ cohorteId: string | null; classeId: string }> = r.groupes.map((g) => ({ cohorteId: parNom.get(g) ?? null, classeId: r.classeId }));
  // Les élèves nommés, réunis dans un groupe à eux (0.22.16) ; une séance par classe où ils sont inscrits (lot 4) :
  // la classe n'y est qu'un support — l'appel et l'absence s'y tiennent —, la colle est une.
  if (r.eleves?.length) {
    const classes = await classesDesEleves(tx, r.eleves, r.annee);
    const groupe = await groupeDesNommes(tx, { periodeId: r.id, annee: r.annee, classeIds: classes.length ? classes : [r.classeId], colleurId: r.colleurId }, r.eleves, r.par ?? r.colleurId);
    for (const classeId of classes.length ? classes : [r.classeId]) groupes.push({ cohorteId: groupe, classeId });
  }
  if (!groupes.length) return 0;
  // Son créneau, de même identifiant que lui (0.22.16) : planches et évaluation s'y rangent.
  const creneauId = await creneauDuRattrapage(tx, r, r.par ?? r.colleurId);
  const ids = groupes.map(() => crypto.randomUUID());
  await tx.insert(seances).values(
    groupes.map(({ cohorteId, classeId }, i) => ({
      id: ids[i],
      type: 'colle',
      annee: r.annee,
      classeId,
      matiereId: r.matiereId,
      debut: `${r.debutLe} ${r.heureDebut}:00`,
      fin: `${r.debutLe} ${r.heureFin}:00`,
      salle: r.salle,
      colleurId: r.colleurId,
      cohorteId,
      // Le rattrapage tient lieu de créneau : planches, dépôt, évaluation s'y rangent (0.22.16).
      creneauColleId: creneauId,
      periodeId: r.id
    }))
  );
  // La séance porte ses élèves (0.22.23) : ceux de son groupe, dans sa classe.
  await poserLesElevesDesSeances(tx, ids);
  return groupes.length;
}

