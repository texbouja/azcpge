/**
 * **Les groupes de colle, en cohortes** (chantier 0.14, lot 2).
 *
 * Tout ce qui lit « le groupe de colle d'un élève » lit la vue
 * `groupes_de_colle` : les cohortes pour une classe qui a sa série *Colle*,
 * l'inscription sinon. Tout ce qui l'écrit passe par `poserLeGroupeDeColle`,
 * qui écrit dans la cohorte quand la série existe.
 */
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import {
  cohortes,
  cohortesClasses,
  cohortesMembres,
  cohortesNatures,
  cohortesSeries,
  groupesDeColle,
  inscriptions
} from '@/db/schema';
import { bornesDeLAnnee } from '@/lib/sis/calendrier';

type Base = ReturnType<typeof baseSis>;
type Tx = Parameters<Parameters<Base['transaction']>[0]>[0];
type Lecteur = Base | Tx;

export const NATURE_COLLE = 'colle';

/**
 * **Le groupe de colle d'une inscription**, en expression SQL : à placer dans
 * un `select` qui lit `inscriptions`. Cohortes ou inscription, selon la
 * classe.
 */
export const groupeDeColleDeLInscription = () =>
  sql<string | null>`(select g.groupe from groupes_de_colle g where g.personne_id = ${inscriptions.personneId} and g.classe_id = ${inscriptions.classeId} and g.annee = ${inscriptions.annee} limit 1)`;

/** Les groupes que portent les élèves d'une classe, une année. */
export async function groupesPortes(base: Lecteur, classeId: string, annee: string): Promise<string[]> {
  const l = await base
    .selectDistinct({ groupe: groupesDeColle.groupe })
    .from(groupesDeColle)
    .where(and(eq(groupesDeColle.classeId, classeId), eq(groupesDeColle.annee, annee)));
  return l.map((g) => g.groupe).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
}

/** Les élèves des groupes nommés, dans une classe. */
export async function membresDesGroupes(base: Lecteur, classeId: string, annee: string, groupes: string[]): Promise<string[]> {
  if (!groupes.length) return [];
  const l = await base
    .select({ personneId: groupesDeColle.personneId })
    .from(groupesDeColle)
    .where(and(eq(groupesDeColle.classeId, classeId), eq(groupesDeColle.annee, annee), inArray(groupesDeColle.groupe, groupes)));
  return [...new Set(l.map((m) => m.personneId))];
}

/** La série *Colle* d'une classe, et ses cohortes par nom ; `null` s'il n'y en a pas encore. */
export async function serieDeColle(base: Lecteur, classeId: string, annee: string) {
  const l = await base
    .select({ serieId: cohortesSeries.id, cohorteId: cohortes.id, nom: cohortes.nom })
    .from(cohortes)
    .innerJoin(cohortesSeries, eq(cohortesSeries.id, cohortes.serieId))
    .innerJoin(cohortesClasses, eq(cohortesClasses.cohorteId, cohortes.id))
    .where(and(eq(cohortesSeries.nature, NATURE_COLLE), eq(cohortes.annee, annee), eq(cohortesClasses.classeId, classeId)))
    .orderBy(asc(cohortes.nom));
  if (!l.length) return null;
  return { serieId: l[0].serieId, cohortes: new Map(l.map((c) => [c.nom, c.cohorteId])) };
}

/** Nom → cohorte, pour une classe ; vide tant que la classe n'a pas sa série. */
export async function cohortesParNom(base: Lecteur, classeId: string, annee: string): Promise<Map<string, string>> {
  return (await serieDeColle(base, classeId, annee))?.cohortes ?? new Map();
}

/**
 * **Pose le groupe de colle d'un élève** dans sa classe : dans la cohorte
 * quand la classe a sa série (créée au besoin sous ce nom), dans
 * l'inscription sinon. `groupe` nul retire l'élève de son groupe.
 */
export async function poserLeGroupeDeColle(
  tx: Tx,
  a: { personneId: string; classeId: string; annee: string; groupe: string | null; par: string }
): Promise<void> {
  const serie = await serieDeColle(tx, a.classeId, a.annee);

  if (!serie) {
    await tx
      .update(inscriptions)
      .set({ groupeColle: a.groupe })
      .where(and(eq(inscriptions.personneId, a.personneId), eq(inscriptions.classeId, a.classeId), eq(inscriptions.annee, a.annee)));
    return;
  }

  await tx.delete(cohortesMembres).where(and(eq(cohortesMembres.serieId, serie.serieId), eq(cohortesMembres.personneId, a.personneId)));
  if (!a.groupe) return;

  let cohorteId = serie.cohortes.get(a.groupe);
  if (!cohorteId) {
    // Un groupe nouveau dans la série : il naît avec les droits de la nature.
    const [nature] = await tx.select().from(cohortesNatures).where(eq(cohortesNatures.id, NATURE_COLLE));
    const { du, au } = bornesDeLAnnee(a.annee);
    cohorteId = crypto.randomUUID();
    await tx.insert(cohortes).values({
      id: cohorteId,
      annee: a.annee,
      serieId: serie.serieId,
      nom: a.groupe,
      debutLe: du,
      finLe: au,
      origine: 'officielle',
      membresPar: 'liste',
      droitMembres: nature.droitMembres,
      droitAnimateurs: nature.droitAnimateurs,
      creePar: a.par,
      creeLe: new Date()
    });
    await tx.insert(cohortesClasses).values({ cohorteId, classeId: a.classeId });
  }
  await tx.insert(cohortesMembres).values({ cohorteId, serieId: serie.serieId, personneId: a.personneId });
}
