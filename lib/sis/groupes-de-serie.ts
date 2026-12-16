/**
 * **Les groupes d'une série, en cohortes** (chantier 0.14, lots 2 et 4) —
 * la colle, le TP.
 *
 * Tout ce qui lit « le groupe d'un élève » lit la vue `groupes_de_serie` :
 * les cohortes pour une classe qui a sa série de cette nature, l'inscription
 * sinon. Tout ce qui l'écrit passe par `poserLeGroupe`, qui écrit dans la
 * cohorte quand la série existe.
 */
import { suivreLesGroupes } from '@/lib/sis/eleves-de-la-seance';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import {
  classes,
  cohortes,
  cohortesClasses,
  cohortesMembres,
  cohortesNatures,
  cohortesSeries,
  groupesDeSerie
} from '@/db/schema';
import { bornesDeLAnnee } from '@/lib/sis/calendrier';

type Base = ReturnType<typeof baseSis>;
type Tx = Parameters<Parameters<Base['transaction']>[0]>[0];
type Lecteur = Base | Tx;

/** Les natures dont une série partage la classe. */
export type NatureDeSerie = 'colle' | 'tp' | 'simulation';

/** Le libellé d'une série créée pour une classe : « Colles — MP1 ». */
const LIBELLES: Record<NatureDeSerie, string> = { colle: 'Colles', tp: 'TP', simulation: 'Simulations' };

/**
 * **Le groupe d'une inscription**, en expression SQL : à placer dans un
 * `select` qui lit `inscriptions`. Cohortes ou inscription, selon la classe.
 */
export const groupeDeLInscription = (nature: NatureDeSerie) =>
  // Colonnes **qualifiées à la main** : dans une requête qui ne lit que
  // `inscriptions`, Drizzle les écrit nues, et `personne_id` désignait alors
  // la colonne de la vue elle-même — chaque élève recevait le premier groupe
  // venu (27 sept.).
  sql<string | null>`(select g.groupe from groupes_de_serie g where g.nature = ${nature} and g.personne_id = "inscriptions"."personne_id" and g.classe_id = "inscriptions"."classe_id" and g.annee = "inscriptions"."annee" limit 1)`;

/** Les groupes que portent les élèves d'une classe, une année. */
export async function groupesPortesDe(base: Lecteur, nature: NatureDeSerie, classeId: string, annee: string): Promise<string[]> {
  const l = await base
    .selectDistinct({ groupe: groupesDeSerie.groupe })
    .from(groupesDeSerie)
    .where(and(eq(groupesDeSerie.nature, nature), eq(groupesDeSerie.classeId, classeId), eq(groupesDeSerie.annee, annee)));
  return l.map((g) => g.groupe).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
}

/** Les élèves des groupes nommés, dans une classe. */
export async function membresDe(base: Lecteur, nature: NatureDeSerie, classeId: string, annee: string, groupes: string[]): Promise<string[]> {
  if (!groupes.length) return [];
  const l = await base
    .select({ personneId: groupesDeSerie.personneId })
    .from(groupesDeSerie)
    .where(
      and(
        eq(groupesDeSerie.nature, nature),
        eq(groupesDeSerie.classeId, classeId),
        eq(groupesDeSerie.annee, annee),
        inArray(groupesDeSerie.groupe, groupes)
      )
    );
  return [...new Set(l.map((m) => m.personneId))];
}

/** Le groupe de chaque élève d'une classe : personne → nom. */
export async function groupesDesEleves(base: Lecteur, nature: NatureDeSerie, classeId: string, annee: string): Promise<Map<string, string>> {
  const l = await base
    .select({ personneId: groupesDeSerie.personneId, groupe: groupesDeSerie.groupe })
    .from(groupesDeSerie)
    .where(and(eq(groupesDeSerie.nature, nature), eq(groupesDeSerie.classeId, classeId), eq(groupesDeSerie.annee, annee)));
  return new Map(l.map((g) => [g.personneId, g.groupe]));
}

/** La série d'une nature pour une classe, et ses cohortes par nom ; `null` s'il n'y en a pas. */
export async function serieDe(base: Lecteur, nature: NatureDeSerie, classeId: string, annee: string) {
  // Quand la classe en a plusieurs, celle de son dernier colloscope : le trimestre en cours (0.22.23, lot 3).
  const laCourante = sql<boolean | null>`${cohortesSeries.id} = (SELECT k.serie_id FROM colloscopes k WHERE k.classe_id = ${classeId} AND k.annee = ${annee} AND k.nature = ${nature} ORDER BY k.debut_le DESC NULLS LAST LIMIT 1)`;
  const l = await base
    .select({ serieId: cohortesSeries.id, cohorteId: cohortes.id, nom: cohortes.nom, courante: laCourante })
    .from(cohortes)
    .innerJoin(cohortesSeries, eq(cohortesSeries.id, cohortes.serieId))
    .innerJoin(cohortesClasses, eq(cohortesClasses.cohorteId, cohortes.id))
    .where(and(eq(cohortesSeries.nature, nature), eq(cohortes.annee, annee), eq(cohortesClasses.classeId, classeId)))
    // Quand la classe en a plusieurs, celle de son dernier colloscope : le trimestre en cours (0.22.23, lot 3).
    .orderBy(sql`${laCourante} DESC NULLS LAST`, asc(cohortes.nom));
  if (!l.length) return null;
  const serieId = l[0].serieId;
  // Les autres séries de la classe — un trimestre passé — ne prêtent pas leurs noms.
  return { serieId, cohortes: new Map(l.filter((c) => !l[0].courante || c.serieId === serieId).map((c) => [c.nom, c.cohorteId])) };
}

/** Nom → cohorte, pour une classe ; vide tant que la classe n'a pas sa série. */
export async function cohortesParNomDe(base: Lecteur, nature: NatureDeSerie, classeId: string, annee: string): Promise<Map<string, string>> {
  return (await serieDe(base, nature, classeId, annee))?.cohortes ?? new Map();
}

/**
 * **Pose le groupe d'un élève** dans sa classe : dans la cohorte quand la
 * classe a sa série (créée au besoin sous ce nom), dans l'inscription sinon.
 * `groupe` nul retire l'élève de son groupe.
 */
export async function poserLeGroupe(
  tx: Tx,
  nature: NatureDeSerie,
  a: { personneId: string; classeId: string; annee: string; groupe: string | null; par: string; libelle?: string }
): Promise<void> {
  let serie = await serieDe(tx, nature, a.classeId, a.annee);

  if (!serie) {
    if (!a.groupe) return;
    // **Le groupe n'est plus une donnée de l'inscription** (0.14) : une
    // classe sans série — celles de la rentrée suivante — reçoit la sienne.
    const [classe] = await tx.select({ nom: classes.nom }).from(classes).where(eq(classes.id, a.classeId));
    const serieId = crypto.randomUUID();
    await tx.insert(cohortesSeries).values({
      id: serieId,
      annee: a.annee,
      nature,
      libelle: a.libelle || `${LIBELLES[nature]} — ${classe?.nom ?? a.classeId}`,
      creePar: a.par,
      creeLe: new Date()
    });
    serie = { serieId, cohortes: new Map() };
  }

  await tx.delete(cohortesMembres).where(and(eq(cohortesMembres.serieId, serie.serieId), eq(cohortesMembres.personneId, a.personneId)));
  // Les colles à venir de la série suivent ; celles qui ont eu lieu gardent leurs élèves (0.22.23).
  const suivre = async (autre?: string) => suivreLesGroupes(tx, [...serie.cohortes.values(), ...(autre ? [autre] : [])], new Date());
  if (!a.groupe) return suivre();

  let cohorteId = serie.cohortes.get(a.groupe);
  if (!cohorteId) {
    // Un groupe nouveau dans la série : il naît avec les droits de la nature.
    const [n] = await tx.select().from(cohortesNatures).where(eq(cohortesNatures.id, nature));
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
      droitMembres: n.droitMembres,
      droitAnimateurs: n.droitAnimateurs,
      creePar: a.par,
      creeLe: new Date()
    });
    await tx.insert(cohortesClasses).values({ cohorteId, classeId: a.classeId });
  }
  await tx.insert(cohortesMembres).values({ cohorteId, serieId: serie.serieId, personneId: a.personneId });
  await suivre(cohorteId);
}
