import { and, asc, eq, gte, inArray, ne } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { affectations, cohortes, cohortesAnimateurs, cohortesMembres, cohortesSeries, inscriptions, periodesClasses, periodesCohortes } from '@/db/schema';
import { NATURE_DE_L_ACTIVITE, NATURE_DU_GROUPE_DE_RATTRAPAGE } from '@/lib/sis/natures';

export { NATURE_DE_L_ACTIVITE };

type Base = ReturnType<typeof baseSis>;
type Tx = Parameters<Parameters<Base['transaction']>[0]>[0];
type Lecteur = Base | Tx;

/**
 * **Une activité, nature de l'Agenda** (chantier 0.20.10) — Sadik, 12 nov.
 * 2026 : « une fois une activité créée, elle devient une Nature à part
 * entière de l'Agenda ». Un événement d'une activité porte la nature du
 * socle `activite`, et l'activité par `periodes_cohortes`.
 *
 * **Sa portée est celle des membres, non des classes** : ses classes sont
 * celles de ses membres, recalculées à chaque écriture et à chaque pose ;
 * chaque séance porte l'activité, si bien que la feuille d'appel, le
 * calendrier (`correctifs.ts`) et l'emploi du temps de l'élève ne
 * montrent que ses membres.
 */

export interface ActiviteDeLAgenda {
  id: string;
  nom: string;
  /** Sa nature d'activité : concentration, concours blanc, renforcement… */
  nature: string;
  debutLe: string;
  finLe: string;
}

/** Les activités qu'un événement peut porter : celles de l'année que leur terme n'a pas passées. */
export async function activitesDeLAgenda(base: Lecteur, annee: string, aujourdhui: string): Promise<ActiviteDeLAgenda[]> {
  return base
    .select({ id: cohortes.id, nom: cohortes.nom, nature: cohortesSeries.nature, debutLe: cohortes.debutLe, finLe: cohortes.finLe })
    .from(cohortes)
    .innerJoin(cohortesSeries, eq(cohortesSeries.id, cohortes.serieId))
    .where(
      and(
        eq(cohortes.annee, annee),
        eq(cohortes.origine, 'professeur'),
        // Celles qui sont tenues par des séances en présentiel (0.20.10, Sadik, 15 nov.).
        eq(cohortes.presentiel, true),
        ne(cohortesSeries.nature, NATURE_DU_GROUPE_DE_RATTRAPAGE),
        gte(cohortes.finLe, aujourdhui)
      )
    )
    .orderBy(asc(cohortes.debutLe), asc(cohortes.nom));
}

/** Les classes de ses membres, cette année-là. */
export async function classesDesMembres(base: Lecteur, cohorteId: string, annee: string): Promise<string[]> {
  const lignes = await base
    .selectDistinct({ classeId: inscriptions.classeId })
    .from(cohortesMembres)
    .innerJoin(inscriptions, and(eq(inscriptions.personneId, cohortesMembres.personneId), eq(inscriptions.annee, annee)))
    .where(eq(cohortesMembres.cohorteId, cohorteId));
  return lignes.map((l) => l.classeId);
}

export type LectureDeLActivite =
  | { ok: true; cohorteId: string; classeIds: string[] }
  | { ok: false; error: 'activite_inconnue' | 'hors_de_l_activite' | 'activite_sans_membre'; champs: string[] };

/**
 * **L'activité d'un événement, vérifiée** : une activité de l'année, et des
 * jours dans sa période ; ses classes, celles de ses membres. Le refus dit
 * le champ fautif.
 */
export async function lireLActivite(base: Lecteur, e: { cohorteId: unknown; annee: string; debutLe: string; finLe: string }): Promise<LectureDeLActivite> {
  const cohorteId = typeof e.cohorteId === 'string' ? e.cohorteId.trim() : '';
  if (!cohorteId) return { ok: false, error: 'activite_inconnue', champs: ['cohorteId'] };
  const [k] = await base
    .select({ id: cohortes.id, annee: cohortes.annee, debutLe: cohortes.debutLe, finLe: cohortes.finLe, origine: cohortes.origine, nature: cohortesSeries.nature, presentiel: cohortes.presentiel })
    .from(cohortes)
    .innerJoin(cohortesSeries, eq(cohortesSeries.id, cohortes.serieId))
    .where(eq(cohortes.id, cohorteId))
    .limit(1);
  if (!k || k.origine !== 'professeur' || !k.presentiel || k.nature === NATURE_DU_GROUPE_DE_RATTRAPAGE || k.annee !== e.annee) {
    return { ok: false, error: 'activite_inconnue', champs: ['cohorteId'] };
  }
  if (e.debutLe < String(k.debutLe) || e.finLe > String(k.finLe)) return { ok: false, error: 'hors_de_l_activite', champs: ['debutLe', 'finLe'] };
  const classeIds = await classesDesMembres(base, cohorteId, e.annee);
  if (!classeIds.length) return { ok: false, error: 'activite_sans_membre', champs: ['cohorteId'] };
  return { ok: true, cohorteId, classeIds };
}

/**
 * **Accorde l'événement à son activité** : son lien, et ses classes —
 * celles des membres. Après la face d'un rattrapage, qui vide
 * `periodes_cohortes` pour toute autre nature.
 */
export async function accorderLActivite(tx: Tx, periodeId: string, cohorteId: string, classeIds: string[]): Promise<void> {
  await tx.delete(periodesCohortes).where(eq(periodesCohortes.periodeId, periodeId));
  await tx.insert(periodesCohortes).values({ periodeId, cohorteId });
  await tx.delete(periodesClasses).where(eq(periodesClasses.periodeId, periodeId));
  if (classeIds.length) await tx.insert(periodesClasses).values(classeIds.map((classeId) => ({ periodeId, classeId })));
}

/** L'activité d'un événement, s'il en a une. */
export async function activiteDeLEvenement(base: Lecteur, periodeId: string): Promise<string | null> {
  const [l] = await base.select({ cohorteId: periodesCohortes.cohorteId }).from(periodesCohortes).where(eq(periodesCohortes.periodeId, periodeId)).limit(1);
  return l?.cohorteId ?? null;
}

/** Les activités de ces événements : événement → { id, nom }. */
export async function activitesDesEvenements(base: Lecteur, periodeIds: string[]): Promise<Map<string, { id: string; nom: string }>> {
  if (!periodeIds.length) return new Map();
  const lignes = await base
    .select({ periodeId: periodesCohortes.periodeId, id: cohortes.id, nom: cohortes.nom })
    .from(periodesCohortes)
    .innerJoin(cohortes, eq(cohortes.id, periodesCohortes.cohorteId))
    .where(and(inArray(periodesCohortes.periodeId, periodeIds), eq(cohortes.origine, 'professeur')));
  return new Map(lignes.map((l) => [l.periodeId, { id: l.id, nom: l.nom }]));
}

/**
 * **L'encadrant d'une activité dans une matière** (15 nov. 2026) : celui de
 * ses animateurs qui enseigne cette matière cette année. Il tient la séance
 * (`remplacant_id`) — l'élève d'un groupe voit le professeur de son groupe,
 * non celui de sa classe. Aucun, ou plusieurs : personne.
 */
export async function encadrantDeLaMatiere(base: Lecteur, cohorteId: string, matiereId: string, annee: string): Promise<string | null> {
  const lignes = await base
    .selectDistinct({ personneId: cohortesAnimateurs.personneId })
    .from(cohortesAnimateurs)
    .innerJoin(affectations, and(eq(affectations.personneId, cohortesAnimateurs.personneId), eq(affectations.matiereId, matiereId), eq(affectations.annee, annee)))
    .where(eq(cohortesAnimateurs.cohorteId, cohorteId));
  return lignes.length === 1 ? lignes[0].personneId : null;
}
