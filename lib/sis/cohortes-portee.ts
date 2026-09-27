/**
 * **Ce que les cohortes d'une personne lui ouvrent** (chantier 0.14, lot 3).
 *
 * La portée (`portee.ts`) dit quelles **classes** une personne tient ; ce
 * module dit quels **élèves** ses cohortes lui ouvrent, écran par écran, par
 * `rbac_cohortes`. Il ne change le sens d'aucun appelant de la portée : une
 * route qui refuse une classe lui demande, en plus, si une cohorte y ouvre
 * quelqu'un.
 *
 * **Qui anime une cohorte** : ceux qu'elle nomme (`cohortes_animateurs`), et
 * — pour une série *Colle* ou *Simulation* — les colleurs du colloscope qui
 * tourne sur elle, lus, jamais recopiés.
 */
import { and, eq, inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import {
  cohortes,
  cohortesAnimateurs,
  cohortesClasses,
  cohortesMembres,
  cohortesSeries,
  collesCreneaux,
  collesLignes,
  colloscopes,
  personnes,
  rbacCohortes
} from '@/db/schema';

type Base = ReturnType<typeof baseSis>;

export interface CohorteTenue {
  cohorteId: string;
  nature: string;
  qualite: 'animateur' | 'membre';
  /** `nommee` : animateur posé dans la cohorte ; `colloscope` : colleur de sa série. */
  source: 'nommee' | 'colloscope';
  classeIds: string[];
  eleves: string[];
}

export type TableauDesCohortes = Array<{ nature: string; qualite: string; ecran: string; action: string; etendue: string }>;

/** Les cohortes qu'une personne anime, une année. */
export async function cohortesAnimees(base: Base, personneId: string, annee: string): Promise<CohorteTenue[]> {
  const [nommees, colleur] = await Promise.all([
    base
      .select({ id: cohortesAnimateurs.cohorteId })
      .from(cohortesAnimateurs)
      .innerJoin(cohortes, eq(cohortes.id, cohortesAnimateurs.cohorteId))
      .where(and(eq(cohortesAnimateurs.personneId, personneId), eq(cohortes.annee, annee))),
    // Colleur d'un créneau : il anime toute la série sur laquelle son colloscope tourne.
    base
      .selectDistinct({ id: cohortes.id })
      .from(collesCreneaux)
      .innerJoin(collesLignes, eq(collesLignes.id, collesCreneaux.ligneId))
      .innerJoin(colloscopes, eq(colloscopes.id, collesLignes.colloscopeId))
      .innerJoin(cohortes, eq(cohortes.serieId, colloscopes.serieId))
      .where(and(eq(collesCreneaux.colleurId, personneId), eq(colloscopes.annee, annee)))
  ]);

  const ids = [...new Set([...nommees, ...colleur].map((c) => c.id))];
  const nommeesIds = new Set(nommees.map((c) => c.id));
  if (!ids.length) return [];

  const [tetes, cl, me] = await Promise.all([
    base
      .select({ id: cohortes.id, nature: cohortesSeries.nature })
      .from(cohortes)
      .innerJoin(cohortesSeries, eq(cohortesSeries.id, cohortes.serieId))
      .where(inArray(cohortes.id, ids)),
    base.select().from(cohortesClasses).where(inArray(cohortesClasses.cohorteId, ids)),
    base.select({ cohorteId: cohortesMembres.cohorteId, personneId: cohortesMembres.personneId }).from(cohortesMembres).where(inArray(cohortesMembres.cohorteId, ids))
  ]);

  return tetes.map((t) => ({
    cohorteId: t.id,
    nature: t.nature,
    qualite: 'animateur' as const,
    source: nommeesIds.has(t.id) ? ('nommee' as const) : ('colloscope' as const),
    classeIds: cl.filter((c) => c.cohorteId === t.id).map((c) => c.classeId),
    eleves: me.filter((m) => m.cohorteId === t.id).map((m) => m.personneId)
  }));
}

/** Les cohortes animées par le compte qui demande, par son adresse. */
export async function cohortesDuCompte(base: Base, adresse: string, annee: string): Promise<CohorteTenue[]> {
  const [fiche] = await base.select({ id: personnes.id }).from(personnes).where(eq(personnes.email, adresse)).limit(1);
  return fiche ? cohortesAnimees(base, fiche.id, annee) : [];
}

export async function lireLeTableauDesCohortes(base: Base, ecran: string): Promise<TableauDesCohortes> {
  return base.select().from(rbacCohortes).where(eq(rbacCohortes.ecran, ecran));
}

/**
 * **Les élèves qu'une classe ouvre à la personne par ses cohortes**, sur un
 * écran et une action — ou `null` : rien, c'est un refus. Pur.
 */
export function elevesParCohorte(
  tableau: TableauDesCohortes,
  tenues: CohorteTenue[],
  classeId: string,
  ecran: string,
  action: string
): Set<string> | null {
  const ouvertes = tenues.filter(
    (c) =>
      c.classeIds.includes(classeId) &&
      tableau.some((l) => l.nature === c.nature && l.qualite === c.qualite && l.ecran === ecran && l.action === action && l.etendue === 'cohorte')
  );
  if (!ouvertes.length) return null;
  return new Set(ouvertes.flatMap((c) => c.eleves));
}

/** Les classes où ses cohortes lui ouvrent au moins un élève, sur un écran. */
export function classesParCohorte(tableau: TableauDesCohortes, tenues: CohorteTenue[], ecran: string, action: string): string[] {
  const classes = new Set(tenues.flatMap((c) => c.classeIds));
  return [...classes].filter((id) => (elevesParCohorte(tableau, tenues, id, ecran, action)?.size ?? 0) > 0);
}
