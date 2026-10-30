/**
 * **Les séances de chacun** (chantier 0.03.8, lot 1) — une seule définition
 * de « ce qui concerne » une classe, un groupe ou un professeur, tirée du
 * calcul unique du temps (`seances`, 0.03.2) :
 *
 * - **la base d'une classe** : ses séances sans groupe — cours, préparations,
 *   TIPE, DS —, ce qui vaut pour toute la classe ;
 * - **le correctif d'un groupe** : les séances d'une cohorte — les colles
 *   d'un groupe de colle, les TP, les demi-groupes, la simulation d'un élève
 *   (une cohorte d'un seul) ;
 * - **un professeur** : ce qu'il tient (ses affectations, hors colles), ce
 *   qu'il remplace (0.03.6), les séances TIPE des classes où il encadre
 *   (0.90), et ses colles et simulations de colleur, toutes classes.
 *
 * *Ma semaine* (`ma-semaine-en-base.ts`) et les calendriers (0.03.8) lisent
 * ici : ce qu'un professeur voit dans l'une est ce qu'il voit dans l'autre.
 */
import { and, asc, eq, gte, inArray, isNull, lte, notInArray, or, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { baseSis } from '@/db/client';
import { affectations, classes, cohortes, inscriptions, matieres, periodes, personnes, seances, tipeSujets } from '@/db/schema';
import { NATURES_DE_COLLOSCOPE, NATURE_DU_TIPE } from '@/lib/sis/natures';

type Base = ReturnType<typeof baseSis>;

export interface SeanceDeCible {
  id: string;
  type: string;
  /** `AAAA-MM-JJ HH:MM:SS`, murale. */
  debut: string;
  fin: string;
  salle: string | null;
  /** La cohorte de la séance — un groupe de colle, de TP, un élève en simulation. */
  groupe: string | null;
  cohorteId: string | null;
  matiere: string | null;
  matiereCourte: string | null;
  classe: string | null;
  classeId: string | null;
  periodeId: string | null;
  libellePeriode: string | null;
  remplacantId: string | null;
  colleurId: string | null;
  /** Le colleur d'une colle, par son nom. */
  colleur: string | null;
}

/** Les bornes d'une période en heure murale : `du` et `au` sont des jours, inclus. */
const entre = (du: string, au: string) => and(gte(seances.debut, `${du} 00:00:00`), lte(seances.debut, `${au} 23:59:59`));

async function lire(base: Base, ou: SQL | undefined, avecAffectations = false): Promise<SeanceDeCible[]> {
  const colleur = alias(personnes, 'colleur');
  const requete = base
    .select({
      id: seances.id,
      type: seances.type,
      debut: seances.debut,
      fin: seances.fin,
      salle: seances.salle,
      groupe: cohortes.nom,
      cohorteId: seances.cohorteId,
      matiere: matieres.nom,
      matiereCourte: matieres.nomCourt,
      classe: classes.nom,
      classeId: seances.classeId,
      periodeId: seances.periodeId,
      libellePeriode: periodes.libelle,
      remplacantId: seances.remplacantId,
      colleurId: seances.colleurId,
      colleur: colleur.nom
    })
    .from(seances)
    .leftJoin(classes, eq(classes.id, seances.classeId))
    .leftJoin(matieres, eq(matieres.id, seances.matiereId))
    .leftJoin(periodes, eq(periodes.id, seances.periodeId))
    .leftJoin(cohortes, eq(cohortes.id, seances.cohorteId))
    .leftJoin(colleur, eq(colleur.id, seances.colleurId));
  const lignes = avecAffectations
    ? await requete
        .leftJoin(
          affectations,
          and(
            eq(affectations.classeId, seances.classeId),
            eq(affectations.matiereId, seances.matiereId),
            eq(affectations.annee, seances.annee),
            notInArray(seances.type, [...NATURES_DE_COLLOSCOPE])
          )
        )
        .where(ou)
        .orderBy(asc(seances.debut))
    : await requete.where(ou).orderBy(asc(seances.debut));
  return lignes as SeanceDeCible[];
}

/** La base d'une classe : ses séances sans groupe. */
export function seancesDeLaBase(base: Base, classeId: string, du: string, au: string): Promise<SeanceDeCible[]> {
  return lire(base, and(eq(seances.classeId, classeId), isNull(seances.cohorteId), entre(du, au)));
}

/** Le correctif d'un groupe : les séances de sa cohorte. */
export function seancesDuGroupe(base: Base, cohorteId: string, du: string, au: string): Promise<SeanceDeCible[]> {
  return lire(base, and(eq(seances.cohorteId, cohorteId), entre(du, au)));
}

/**
 * Les séances d'un professeur, triées : ce qu'il tient — sauf qu'un autre le
 * remplace —, ce qu'il remplace, ses colles et simulations de colleur, et
 * les séances TIPE des classes où il encadre.
 */
export async function seancesDuProfesseur(base: Base, personneId: string, du: string, au: string, annee: string): Promise<SeanceDeCible[]> {
  const tenues = await lire(
    base,
    and(
      entre(du, au),
      or(and(eq(affectations.personneId, personneId), isNull(seances.remplacantId)), eq(seances.remplacantId, personneId), eq(seances.colleurId, personneId))
    ),
    true
  );
  const sesClassesTipe = await classesOuJEncadre(base, personneId, annee);
  const tipe = sesClassesTipe.length ? await lire(base, and(eq(seances.type, NATURE_DU_TIPE), inArray(seances.classeId, sesClassesTipe), entre(du, au))) : [];
  // Un ordre sûr pour des séances à la même heure : la base ne le garantissait pas.
  return [...tenues, ...tipe].sort((a, b) => a.debut.localeCompare(b.debut) || (a.classe ?? '').localeCompare(b.classe ?? '') || (a.matiere ?? '').localeCompare(b.matiere ?? '') || (a.groupe ?? '').localeCompare(b.groupe ?? ''));
}

/** Ce qu'un professeur tient ou remplace, hors ses colles et simulations de colleur : la base de son calendrier. */
export const coursDuProfesseur = (lues: SeanceDeCible[], personneId: string) => lues.filter((s) => s.colleurId !== personneId);

/** Ses colles et simulations de colleur, toutes classes : le correctif de son calendrier. */
export const collesDuProfesseur = (lues: SeanceDeCible[], personneId: string) => lues.filter((s) => s.colleurId === personneId);

/** Les classes où cette personne encadre le TIPE : par défaut, ou par un élève coché (0.90). */
export async function classesOuJEncadre(base: Base, personneId: string, annee: string): Promise<string[]> {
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
