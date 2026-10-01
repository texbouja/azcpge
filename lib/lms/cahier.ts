import { and, asc, eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { affectations, cahierEntrees, cohortes, seances, type ModeDeCahier } from '@/db/schema';
import { tenantDeLaSeance, TYPES_DU_CAHIER, type EntreeLue } from '@/lib/lms/cahier-regles';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Le cahier de textes en base** (chantier 0.25, lot 1) — les séances d'un
 * cours avec leur entrée, et l'écriture d'une entrée.
 */
export interface SeanceDuCahier {
  id: string;
  type: string;
  classeId: string;
  matiereId: string | null;
  annee: string;
  /** Heures murales, `AAAA-MM-JJ HH:MM:SS`. */
  debut: string;
  fin: string;
  cohorteId: string | null;
  groupe: string | null;
  /** Qui la tient : remplaçant, sinon titulaire. */
  tenantId: string | null;
  entree: {
    mode: ModeDeCahier;
    contenu: string;
    travail: string;
    travailPour: string | null;
    auteur: string;
    creeLe: Date;
    modifieeLe: Date | null;
  } | null;
}

function lignes(base: Base) {
  return base
    .select({
      id: seances.id,
      type: seances.type,
      classeId: seances.classeId,
      matiereId: seances.matiereId,
      annee: seances.annee,
      debut: seances.debut,
      fin: seances.fin,
      cohorteId: seances.cohorteId,
      groupe: cohortes.nom,
      remplacantId: seances.remplacantId,
      titulaireId: affectations.personneId,
      mode: cahierEntrees.mode,
      contenu: cahierEntrees.contenu,
      travail: cahierEntrees.travail,
      travailPour: cahierEntrees.travailPour,
      auteur: cahierEntrees.auteur,
      creeLe: cahierEntrees.creeLe,
      modifieeLe: cahierEntrees.modifieeLe
    })
    .from(seances)
    .leftJoin(cohortes, eq(cohortes.id, seances.cohorteId))
    .leftJoin(affectations, and(eq(affectations.classeId, seances.classeId), eq(affectations.matiereId, seances.matiereId), eq(affectations.annee, seances.annee)))
    .leftJoin(cahierEntrees, eq(cahierEntrees.seanceId, seances.id));
}

type Ligne = Awaited<ReturnType<ReturnType<typeof lignes>['where']>>[number];

const enSeance = (l: Ligne): SeanceDuCahier => ({
  id: l.id,
  type: l.type,
  classeId: l.classeId,
  matiereId: l.matiereId,
  annee: l.annee,
  debut: l.debut,
  fin: l.fin,
  cohorteId: l.cohorteId,
  groupe: l.groupe,
  tenantId: tenantDeLaSeance(l),
  entree: l.mode
    ? {
        mode: l.mode,
        contenu: l.contenu ?? '',
        travail: l.travail ?? '',
        travailPour: l.travailPour,
        auteur: l.auteur ?? '',
        creeLe: l.creeLe as Date,
        modifieeLe: l.modifieeLe
      }
    : null
});

/** Les séances de cours et de TP d'un cours, une année, dans l'ordre. */
export async function seancesDuCours(base: Base, { classeId, matiereId, annee }: { classeId: string; matiereId: string; annee: string }): Promise<SeanceDuCahier[]> {
  const ls = await lignes(base)
    .where(and(eq(seances.classeId, classeId), eq(seances.matiereId, matiereId), eq(seances.annee, annee), inArray(seances.type, [...TYPES_DU_CAHIER])))
    .orderBy(asc(seances.debut));
  return ls.map(enSeance);
}

export async function laSeance(base: Base, seanceId: string): Promise<SeanceDuCahier | null> {
  const [l] = await lignes(base).where(eq(seances.id, seanceId)).limit(1);
  return l ? enSeance(l) : null;
}

/**
 * **Écrit l'entrée d'une séance** — la crée ou la remplace. La première
 * écriture **détache la séance de sa règle** : ce qui porte une trace survit
 * à la règle qui l'a posé, comme une séance appelée.
 */
export async function ecrireLEntree(base: Base, seanceId: string, e: EntreeLue, auteur: string): Promise<void> {
  await base.transaction(async (tx) => {
    await tx
      .insert(cahierEntrees)
      .values({ seanceId, ...e, auteur })
      .onConflictDoUpdate({ target: cahierEntrees.seanceId, set: { ...e, auteur, modifieeLe: new Date() } });
    await tx.update(seances).set({ detachee: true }).where(eq(seances.id, seanceId));
  });
}
