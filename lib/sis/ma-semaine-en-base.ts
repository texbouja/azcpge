/**
 * **Ma semaine, en base** (chantier 0.22, lot 3.1) — les séances et les
 * événements de l'Agenda qui concernent directement une personne, une
 * semaine. Voir `lib/sis/ma-semaine.ts` pour la composition.
 */
import { and, asc, eq, gte, inArray, isNotNull, lte, notInArray, or } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { affectations, classes, cohortes, collesRattrapages, inscriptions, matieres, periodes, periodesClasses, periodesCohortes, personnes, seances, tipeSujets } from '@/db/schema';
import { anneeScolaire } from '@/lib/sis/horloge';
import { jourDecale } from '@/lib/sis/recurrence';
import { composerLaSemaine, type EvenementDuProf, type JourDeLaSemaine } from '@/lib/sis/ma-semaine';
import { NATURES_DE_COLLOSCOPE, NATURE_DU_RATTRAPAGE, NATURE_DU_TIPE } from '@/lib/sis/natures';

type Base = ReturnType<typeof baseSis>;

/** `null` : la personne n'a pas de fiche, elle n'assure rien. */
export async function semaineDe(base: Base, adresse: string, lundi: string): Promise<JourDeLaSemaine[] | null> {
  const dimanche = jourDecale(lundi, 6);
  const annee = anneeScolaire(lundi);

  const [moi] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.email, adresse)).limit(1);
  if (!moi) return null;

  const lesSeances = await base
    .select({
      type: seances.type,
      debut: seances.debut,
      fin: seances.fin,
      matiere: matieres.nomCourt,
      classe: classes.nom,
      // Le groupe de la séance — TP, colle, simulation : sa cohorte (0.14).
      groupe: cohortes.nom,
      salle: seances.salle,
      periodeId: seances.periodeId,
      libellePeriode: periodes.libelle,
      remplacantId: seances.remplacantId
    })
    .from(seances)
    .leftJoin(classes, eq(classes.id, seances.classeId))
    .leftJoin(matieres, eq(matieres.id, seances.matiereId))
    .leftJoin(periodes, eq(periodes.id, seances.periodeId))
    .leftJoin(cohortes, eq(cohortes.id, seances.cohorteId))
    .leftJoin(
      affectations,
      and(
        eq(affectations.classeId, seances.classeId),
        eq(affectations.matiereId, seances.matiereId),
        eq(affectations.annee, seances.annee),
        notInArray(seances.type, [...NATURES_DE_COLLOSCOPE])
      )
    )
    .where(
      and(
        gte(seances.debut, `${lundi} 00:00:00`),
        lte(seances.debut, `${dimanche} 23:59:59`),
        or(eq(affectations.personneId, moi.id), eq(seances.remplacantId, moi.id), eq(seances.colleurId, moi.id))
      )
    )
    .orderBy(asc(seances.debut));

  // **La séance TIPE n'a pas de matière** (0.90) : elle est dans la semaine
  // de chaque encadrant de la classe — par défaut, ou qui y encadre un élève.
  const sesClassesTipe = await classesOuJEncadre(base, moi.id, annee);
  const seancesTipe = sesClassesTipe.length
    ? await base
        .select({
          type: seances.type,
          debut: seances.debut,
          fin: seances.fin,
          matiere: matieres.nomCourt,
          classe: classes.nom,
          groupe: cohortes.nom,
          salle: seances.salle,
          periodeId: seances.periodeId,
          libellePeriode: periodes.libelle,
          remplacantId: seances.remplacantId
        })
        .from(seances)
        .leftJoin(classes, eq(classes.id, seances.classeId))
        .leftJoin(matieres, eq(matieres.id, seances.matiereId))
        .leftJoin(periodes, eq(periodes.id, seances.periodeId))
        .leftJoin(cohortes, eq(cohortes.id, seances.cohorteId))
        .where(
          and(
            eq(seances.type, NATURE_DU_TIPE),
            inArray(seances.classeId, sesClassesTipe),
            gte(seances.debut, `${lundi} 00:00:00`),
            lte(seances.debut, `${dimanche} 23:59:59`)
          )
        )
    : [];
  lesSeances.push(...seancesTipe);
  lesSeances.sort((a, b) => a.debut.localeCompare(b.debut));

  // Ses (classe, matière) de l'année : ce qui fait qu'un DS ou un conseil le concerne.
  const sesAffectations = await base
    .select({
      classeId: affectations.classeId,
      matiereId: affectations.matiereId
    })
    .from(affectations)
    .where(and(eq(affectations.personneId, moi.id), eq(affectations.annee, annee), isNotNull(affectations.matiereId)));
  const paires = new Set(sesAffectations.map((a) => `${a.classeId}|${a.matiereId}`));
  const sesClasses = new Set(sesAffectations.map((a) => a.classeId));

  const candidats = await base
    .select({
      id: periodes.id,
      type: periodes.type,
      libelle: periodes.libelle,
      debutLe: periodes.debutLe,
      finLe: periodes.finLe,
      heureDebut: periodes.heureDebut,
      heureFin: periodes.heureFin,
      matiereId: periodes.matiereId,
      matiere: matieres.nomCourt,
      colleurId: collesRattrapages.colleurId,
      publieLe: collesRattrapages.publieLe,
      salle: collesRattrapages.salle
    })
    .from(periodes)
    .leftJoin(matieres, eq(matieres.id, periodes.matiereId))
    .leftJoin(collesRattrapages, eq(collesRattrapages.periodeId, periodes.id))
    .where(
      and(
        eq(periodes.annee, annee),
        lte(periodes.debutLe, dimanche),
        gte(periodes.finLe, lundi),
        inArray(periodes.type, ['devoir', 'conseil', NATURE_DU_RATTRAPAGE])
      )
    );

  const ids = candidats.map((c) => c.id);
  const [liens, groupes] = ids.length
    ? await Promise.all([
        base
          .select({
            periodeId: periodesClasses.periodeId,
            classeId: periodesClasses.classeId,
            nom: classes.nom
          })
          .from(periodesClasses)
          .innerJoin(classes, eq(classes.id, periodesClasses.classeId))
          .where(inArray(periodesClasses.periodeId, ids)),
        base
          .select({ periodeId: periodesCohortes.periodeId, groupe: cohortes.nom })
          .from(periodesCohortes)
          .innerJoin(cohortes, eq(cohortes.id, periodesCohortes.cohorteId))
          .where(inArray(periodesCohortes.periodeId, ids))
      ])
    : [[], []];

  const evenements: EvenementDuProf[] = candidats
    .filter((c) => {
      const cl = liens.filter((l) => l.periodeId === c.id).map((l) => l.classeId);
      if (c.type === 'devoir') return !!c.matiereId && cl.some((id) => paires.has(`${id}|${c.matiereId}`));
      if (c.type === 'conseil') return cl.some((id) => sesClasses.has(id));
      return c.colleurId === moi.id && !!c.publieLe;
    })
    .map((c) => ({
      id: c.id,
      type: c.type,
      libelle: c.libelle,
      debutLe: c.debutLe,
      finLe: c.finLe,
      heureDebut: c.heureDebut,
      heureFin: c.heureFin,
      matiere: c.matiere,
      classes: liens
        .filter((l) => l.periodeId === c.id)
        .map((l) => l.nom)
        .sort(),
      groupes: groupes
        .filter((g) => g.periodeId === c.id)
        .map((g) => g.groupe)
        .sort(),
      salle: c.salle
    }));

  return composerLaSemaine(
    lundi,
    lesSeances.map((s) => ({ ...s, remplace: s.remplacantId === moi.id })),
    evenements
  );
}

/** Les classes où cette personne encadre le TIPE : par défaut, ou par un élève coché (0.90). */
async function classesOuJEncadre(base: Base, personneId: string, annee: string): Promise<string[]> {
  const parDefaut = await base
    .selectDistinct({ id: affectations.classeId })
    .from(affectations)
    .innerJoin(matieres, eq(matieres.id, affectations.matiereId))
    .where(and(eq(affectations.personneId, personneId), eq(affectations.annee, annee), eq(matieres.tipe, true)));
  const parSesEleves = await base
    .selectDistinct({ id: inscriptions.classeId })
    .from(tipeSujets)
    .innerJoin(inscriptions, and(eq(inscriptions.personneId, tipeSujets.eleveId), eq(inscriptions.annee, tipeSujets.annee)))
    .where(and(eq(tipeSujets.encadrantId, personneId), eq(tipeSujets.annee, annee)));
  return [...new Set([...parDefaut, ...parSesEleves].map((c) => c.id))];
}

