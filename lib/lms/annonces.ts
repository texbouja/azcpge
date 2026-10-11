import { and, desc, eq, inArray, isNull, lt, or, type SQL } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type * as schema from '@/db/schema';
import { inscriptions, lmsAnnonces, lmsAnnoncesClasses, lmsAnnoncesCohortes, lmsAnnoncesPersonnes } from '@/db/schema';
import { cohortesDeLActeur } from '@/lib/lms/acces';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';

type Base = PostgresJsDatabase<typeof schema>;

/**
 * **Le mur** (chantier 0.34) — qui lit une annonce, qui la commente, qui la
 * modère (plan § 2, § 5, § 9).
 *
 * - **lire** : le superStaff (et l'administration applicative, `consulter_tout`),
 *   tout ; l'auteur, les siennes ; les autres, ce qui leur est adressé — leur
 *   classe, une activité dont ils sont membres ou animateurs, leur nom ;
 * - **écrire** : qui lit — le superStaff compris (Sadik, 11 oct.) ;
 * - **modérer**, **retirer** : l'auteur, lui seul.
 *
 * Une annonce retirée quitte le Flux, son fil avec : personne ne la lit plus.
 */
export interface Lecteur {
  adresse: string;
  tout: boolean;
  /** Les classes où il est inscrit, toutes années : une classe est d'une année. */
  classes: Set<string>;
  /** Les activités dont il est membre, ou qu'il forme ou anime. */
  cohortes: Set<string>;
  personneId: string | null;
}

export interface PublicDAnnonce {
  auteur: string;
  retireeLe: Date | null;
  classes: string[];
  cohortes: string[];
  personnes: string[];
}

export interface DroitsSurLAnnonce {
  lire: boolean;
  ecrire: boolean;
  moderer: boolean;
}

export function droitsSurLAnnonce(lecteur: Lecteur, annonce: PublicDAnnonce): DroitsSurLAnnonce {
  if (annonce.retireeLe) return { lire: false, ecrire: false, moderer: false };
  const auteur = annonce.auteur === lecteur.adresse;
  const lire =
    lecteur.tout ||
    auteur ||
    annonce.classes.some((c) => lecteur.classes.has(c)) ||
    annonce.cohortes.some((k) => lecteur.cohortes.has(k)) ||
    (!!lecteur.personneId && annonce.personnes.includes(lecteur.personneId));
  return { lire, ecrire: lire, moderer: lire && auteur };
}

/** Le lecteur d'une adresse : ses classes, ses activités. `tout` : la portée `consulter_tout`. */
export async function lecteurDe(base: Base, adresse: string, tout: boolean): Promise<Lecteur> {
  const personneId = await personneParAdresse(base, adresse);
  const [lignes, cohortes] = await Promise.all([
    personneId
      ? base.select({ classeId: inscriptions.classeId }).from(inscriptions).where(eq(inscriptions.personneId, personneId))
      : Promise.resolve([]),
    cohortesDeLActeur(base, adresse, personneId)
  ]);
  return {
    adresse,
    tout,
    personneId,
    classes: new Set(lignes.map((l) => l.classeId)),
    cohortes: new Set([...cohortes.membre, ...cohortes.animees.keys()])
  };
}

/**
 * **La condition de lecture, en SQL** — la même que `droitsSurLAnnonce`, pour
 * ne lire en base que ce qui se montre. Le superStaff n'a pas de condition.
 */
function lisiblesPar(base: Base, lecteur: Lecteur): SQL | undefined {
  if (lecteur.tout) return undefined;
  const voies: SQL[] = [eq(lmsAnnonces.auteur, lecteur.adresse)];
  if (lecteur.classes.size) {
    voies.push(
      inArray(
        lmsAnnonces.id,
        base.select({ id: lmsAnnoncesClasses.annonceId }).from(lmsAnnoncesClasses).where(inArray(lmsAnnoncesClasses.classeId, [...lecteur.classes]))
      )
    );
  }
  if (lecteur.cohortes.size) {
    voies.push(
      inArray(
        lmsAnnonces.id,
        base.select({ id: lmsAnnoncesCohortes.annonceId }).from(lmsAnnoncesCohortes).where(inArray(lmsAnnoncesCohortes.cohorteId, [...lecteur.cohortes]))
      )
    );
  }
  if (lecteur.personneId) {
    voies.push(
      inArray(
        lmsAnnonces.id,
        base.select({ id: lmsAnnoncesPersonnes.annonceId }).from(lmsAnnoncesPersonnes).where(eq(lmsAnnoncesPersonnes.personneId, lecteur.personneId))
      )
    );
  }
  return or(...voies);
}

export type Annonce = typeof lmsAnnonces.$inferSelect & { classes: string[]; cohortes: string[]; personnes: string[] };

/** Le public de quelques annonces, lu d'un coup. */
export async function publicsDe(base: Base, ids: string[]): Promise<Map<string, Pick<Annonce, 'classes' | 'cohortes' | 'personnes'>>> {
  const publics = new Map(ids.map((id) => [id, { classes: [] as string[], cohortes: [] as string[], personnes: [] as string[] }]));
  if (!ids.length) return publics;
  const [c, k, p] = await Promise.all([
    base.select().from(lmsAnnoncesClasses).where(inArray(lmsAnnoncesClasses.annonceId, ids)),
    base.select().from(lmsAnnoncesCohortes).where(inArray(lmsAnnoncesCohortes.annonceId, ids)),
    base.select().from(lmsAnnoncesPersonnes).where(inArray(lmsAnnoncesPersonnes.annonceId, ids))
  ]);
  for (const l of c) publics.get(l.annonceId)?.classes.push(l.classeId);
  for (const l of k) publics.get(l.annonceId)?.cohortes.push(l.cohorteId);
  for (const l of p) publics.get(l.annonceId)?.personnes.push(l.personneId);
  return publics;
}

/** **Le Flux** d'un lecteur, pour une année : la plus récente en tête, par pages. */
export async function lireLeFlux(base: Base, lecteur: Lecteur, annee: string, avant: Date | null, limite: number): Promise<Annonce[]> {
  const lignes = await base
    .select()
    .from(lmsAnnonces)
    .where(and(eq(lmsAnnonces.annee, annee), isNull(lmsAnnonces.retireeLe), avant ? lt(lmsAnnonces.emiseLe, avant) : undefined, lisiblesPar(base, lecteur)))
    .orderBy(desc(lmsAnnonces.emiseLe))
    .limit(limite);
  const publics = await publicsDe(
    base,
    lignes.map((l) => l.id)
  );
  return lignes.map((l) => ({ ...l, ...(publics.get(l.id) ?? { classes: [], cohortes: [], personnes: [] }) }));
}

/** Une annonce et son public ; `null` si elle n'existe pas. */
export async function lireLAnnonce(base: Base, id: string): Promise<Annonce | null> {
  const [ligne] = await base.select().from(lmsAnnonces).where(eq(lmsAnnonces.id, id)).limit(1);
  if (!ligne) return null;
  const publics = await publicsDe(base, [id]);
  return { ...ligne, ...(publics.get(id) ?? { classes: [], cohortes: [], personnes: [] }) };
}
